import { Router } from 'express'
import multer from 'multer'
import crypto from 'crypto'
import mongoose from 'mongoose'
import { GridFSBucket } from 'mongodb'
import Firmware from '../models/Firmware.js'
import Device from '../models/Device.js'
import User from '../models/User.js'
import { requireAuth } from '../middleware/auth.js'
import { optionalAuth } from '../middleware/optionalAuth.js'
import { requireRole } from '../middleware/requireRole.js'
import { canManage, canView, getActor, listFilter } from '../lib/firmwareAccess.js'
import { canManageDevice } from '../lib/deviceAccess.js'
import { logActivity } from '../lib/activityLog.js'
import { nextVersionForDevice } from '../lib/version.js'

const router = Router()
const canEditFirmware = requireRole('admin', 'editor')

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 32 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const name = (file.originalname || '').toLowerCase()
    if (!name.endsWith('.bin')) {
      return cb(new Error('Chỉ chấp nhận file .bin'))
    }
    cb(null, true)
  },
})

function getBucket() {
  if (!mongoose.connection.db) {
    throw new Error('MongoDB chưa kết nối')
  }
  return new GridFSBucket(mongoose.connection.db, { bucketName: 'firmware' })
}

function uploadBufferToGridFS(file) {
  const bucket = getBucket()
  return new Promise((resolve, reject) => {
    const stream = bucket.openUploadStream(file.originalname, {
      contentType: 'application/octet-stream',
      metadata: { uploadedAt: new Date().toISOString() },
    })
    stream.on('error', reject)
    stream.on('finish', () => resolve(stream.id))
    stream.end(file.buffer)
  })
}

async function deleteGridFsFile(fileId) {
  if (!fileId) return
  const bucket = getBucket()
  try {
    await bucket.delete(fileId)
  } catch (err) {
    console.warn('GridFS delete:', err.message)
  }
}

function activeOnly(extra = {}) {
  return { deletedAt: null, ...extra }
}

function deletedOnly(extra = {}) {
  return { deletedAt: { $ne: null }, ...extra }
}

function devicePaths(projectKey) {
  const q = encodeURIComponent(projectKey)
  return {
    latestPath: `/api/firmware/latest?device=${q}`,
    downloadPath: `/api/firmware/download?device=${q}`,
  }
}

function toDto(doc, ownerMap = {}) {
  const paths = devicePaths(doc.projectKey)
  const ownerId = doc.ownerId?.toString?.() ?? doc.ownerId ?? null
  const owner = ownerId ? ownerMap[ownerId] : null
  return {
    id: doc._id.toString(),
    projectKey: doc.projectKey,
    projectName: doc.projectName,
    version: doc.version,
    fileName: doc.fileName,
    size: doc.size || 0,
    sha256: doc.sha256 || '',
    releaseNotes: doc.releaseNotes || '',
    note: doc.releaseNotes || '',
    ownerId,
    ownerEmail: owner?.email || doc.ownerEmail || null,
    ownerName: owner?.displayName || doc.ownerName || null,
    downloadPath: `/api/firmware/${doc._id.toString()}/download`,
    ...paths,
    deletedAt: doc.deletedAt?.toISOString?.() ?? doc.deletedAt ?? null,
    isDeleted: Boolean(doc.deletedAt),
    createdAt: doc.createdAt?.toISOString?.() ?? doc.createdAt,
    updatedAt: doc.updatedAt?.toISOString?.() ?? doc.updatedAt,
  }
}

async function ownerMapForRows(rows) {
  const ids = [...new Set(rows.map((r) => r.ownerId?.toString?.()).filter(Boolean))]
  if (!ids.length) return {}
  const users = await User.find({ _id: { $in: ids } }).select('email displayName').lean()
  const map = {}
  for (const u of users) {
    map[u._id.toString()] = { email: u.email, displayName: u.displayName }
  }
  return map
}

async function findLatestByDevice(device) {
  const key = String(device || '').trim()
  if (!key) return null
  return Firmware.findOne(activeOnly({ projectKey: key })).sort({ createdAt: -1 }).lean()
}

function streamFirmwareFile(doc, res) {
  const bucket = getBucket()
  res.setHeader('Content-Type', 'application/octet-stream')
  res.setHeader('Content-Disposition', `attachment; filename="${doc.fileName || 'firmware.bin'}"`)
  if (doc.size) {
    res.setHeader('Content-Length', String(doc.size))
  }
  if (doc.sha256) {
    res.setHeader('X-Firmware-SHA256', doc.sha256)
  }
  if (doc.version) {
    res.setHeader('X-Firmware-Version', doc.version)
  }

  const download = bucket.openDownloadStream(doc.fileId)
  download.on('error', () => {
    if (!res.headersSent) {
      res.status(404).json({ message: 'File không còn trên MongoDB.' })
    } else {
      res.destroy()
    }
  })
  download.pipe(res)
}

async function findByIdOr404(id, { allowDeleted = false } = {}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { error: { status: 400, message: 'ID không hợp lệ.' } }
  }
  const filter = allowDeleted ? { _id: id } : activeOnly({ _id: id })
  const doc = await Firmware.findOne(filter)
  if (!doc) {
    return { error: { status: 404, message: 'Không tìm thấy firmware.' } }
  }
  return { doc }
}

/** Danh sách — có token: admin xem tất cả, user khác chỉ firmware của mình; không token: catalog công khai */
async function listFirmware(req, res) {
  try {
    const device = String(req.query.device || '').trim()
    const showDeleted = req.query.deleted === 'true'
    const actor = await getActor(req)

    if (showDeleted && !actor) {
      return res.status(401).json({ message: 'Cần đăng nhập để xem thùng rác.' })
    }
    if (showDeleted && actor?.role === 'viewer') {
      return res.status(403).json({ message: 'Bạn không có quyền xem thùng rác.' })
    }

    const filter = showDeleted ? deletedOnly() : activeOnly()
    Object.assign(filter, listFilter(actor))
    if (device) filter.projectKey = device

    const rows = await Firmware.find(filter).sort({ createdAt: -1 }).lean()
    const owners = await ownerMapForRows(rows)
    return res.json(rows.map((r) => toDto(r, owners)))
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không lấy được danh sách.' })
  }
}

router.get('/', optionalAuth, listFirmware)

/** Danh sách device — theo quyền người gọi */
router.get('/devices', optionalAuth, async (req, res) => {
  try {
    const actor = await getActor(req)
    const filter = activeOnly(listFilter(actor))
    const rows = await Firmware.find(filter).sort({ createdAt: -1 }).lean()
    const owners = await ownerMapForRows(rows)
    const map = new Map()
    for (const doc of rows) {
      if (!map.has(doc.projectKey)) {
        map.set(doc.projectKey, {
          projectKey: doc.projectKey,
          projectName: doc.projectName || doc.projectKey,
          latest: toDto(doc, owners),
          count: 1,
        })
      } else {
        map.get(doc.projectKey).count += 1
      }
    }
    return res.json([...map.values()])
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không lấy được danh sách device.' })
  }
})

/** ESP32: GET /api/firmware/latest?device=... */
router.get('/latest', async (req, res) => {
  try {
    const device = String(req.query.device || '').trim()
    if (!device) {
      return res.status(400).json({ message: 'Thiếu query device.' })
    }
    const doc = await findLatestByDevice(device)
    if (!doc) {
      return res.status(404).json({ message: 'Chưa có firmware cho device này.', device })
    }
    const paths = devicePaths(device)
    const note = doc.releaseNotes || ''
    return res.json({
      ok: true,
      available: true,
      device,
      projectKey: doc.projectKey,
      version: doc.version,
      firmwareVersion: doc.version,
      note,
      releaseNotes: note,
      fileName: doc.fileName,
      size: doc.size || 0,
      sha256: doc.sha256 || '',
      downloadPath: paths.downloadPath,
      url: paths.downloadPath,
      createdAt: doc.createdAt?.toISOString?.() ?? doc.createdAt,
    })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Lỗi lấy firmware mới nhất.' })
  }
})

/** ESP32: GET /api/firmware/download?device=... */
router.get('/download', async (req, res) => {
  try {
    const device = String(req.query.device || '').trim()
    if (!device) {
      return res.status(400).json({ message: 'Thiếu query device.' })
    }
    const doc = await findLatestByDevice(device)
    if (!doc?.fileId) {
      return res.status(404).json({ message: 'Chưa có firmware cho device này.', device })
    }
    streamFirmwareFile(doc, res)
  } catch (err) {
    console.error(err)
    if (!res.headersSent) {
      res.status(500).json({ message: 'Lỗi tải file.' })
    }
  }
})

/** Chi tiết một bản firmware */
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const actor = await getActor(req)
    const { doc, error } = await findByIdOr404(req.params.id, { allowDeleted: true })
    if (error) return res.status(error.status).json({ message: error.message })
    if (!canView(doc, actor)) {
      return res.status(403).json({ message: 'Bạn không có quyền xem firmware này.' })
    }
    const owners = await ownerMapForRows([doc])
    return res.json(toDto(doc, owners))
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không lấy được firmware.' })
  }
})

router.get('/:id/download', async (req, res) => {
  try {
    const { doc, error } = await findByIdOr404(req.params.id, { allowDeleted: true })
    if (error) return res.status(error.status).json({ message: error.message })
    if (!doc.fileId) {
      return res.status(404).json({ message: 'File không tồn tại.' })
    }
    streamFirmwareFile(doc, res)
  } catch (err) {
    console.error(err)
    if (!res.headersSent) {
      res.status(500).json({ message: 'Lỗi tải file.' })
    }
  }
})

/** Cập nhật metadata (version, ghi chú, tên dự án) */
router.patch('/:id', requireAuth, canEditFirmware, async (req, res) => {
  try {
    const actor = await getActor(req)
    const { doc, error } = await findByIdOr404(req.params.id)
    if (error) return res.status(error.status).json({ message: error.message })
    if (!canManage(doc, actor)) {
      return res.status(403).json({ message: 'Chỉ chủ sở hữu hoặc quản trị viên mới sửa được firmware này.' })
    }

    const { version, releaseNotes, projectName } = req.body
    if (version !== undefined) {
      const v = String(version).trim()
      if (!v) return res.status(400).json({ message: 'Version không được rỗng.' })
      doc.version = v
    }
    if (releaseNotes !== undefined) {
      doc.releaseNotes = String(releaseNotes).trim()
    }
    if (projectName !== undefined) {
      doc.projectName = String(projectName).trim()
    }

    await doc.save()
    await logActivity({ userId: req.userId, action: 'update', firmware: doc })
    const owners = await ownerMapForRows([doc])
    return res.json(toDto(doc, owners))
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không cập nhật được firmware.' })
  }
})

/** Xóa mềm — chuyển vào thùng rác */
router.delete('/:id', requireAuth, canEditFirmware, async (req, res) => {
  try {
    const actor = await getActor(req)
    const { doc, error } = await findByIdOr404(req.params.id)
    if (error) return res.status(error.status).json({ message: error.message })
    if (!canManage(doc, actor)) {
      return res.status(403).json({ message: 'Chỉ chủ sở hữu hoặc quản trị viên mới xóa được firmware này.' })
    }

    doc.deletedAt = new Date()
    doc.deletedBy = req.userId || null
    await doc.save()
    await logActivity({ userId: req.userId, action: 'soft_delete', firmware: doc })

    const owners = await ownerMapForRows([doc])
    return res.json({ ok: true, id: req.params.id, soft: true, ...toDto(doc, owners) })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không xóa được firmware.' })
  }
})

/** Khôi phục từ thùng rác */
router.post('/:id/restore', requireAuth, canEditFirmware, async (req, res) => {
  try {
    const actor = await getActor(req)
    const { doc, error } = await findByIdOr404(req.params.id, { allowDeleted: true })
    if (error) return res.status(error.status).json({ message: error.message })
    if (!canManage(doc, actor)) {
      return res.status(403).json({ message: 'Chỉ chủ sở hữu hoặc quản trị viên mới khôi phục được firmware này.' })
    }
    if (!doc.deletedAt) {
      return res.status(400).json({ message: 'Firmware chưa bị xóa.' })
    }

    doc.deletedAt = null
    doc.deletedBy = null
    await doc.save()
    await logActivity({ userId: req.userId, action: 'restore', firmware: doc })

    const owners = await ownerMapForRows([doc])
    return res.json({ ok: true, restored: true, ...toDto(doc, owners) })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không khôi phục được firmware.' })
  }
})

/** Xóa vĩnh viễn — chủ sở hữu hoặc admin */
router.delete('/:id/permanent', requireAuth, async (req, res) => {
  try {
    const actor = await getActor(req)
    if (!actor || actor.role === 'viewer') {
      return res.status(403).json({ message: 'Bạn không có quyền xóa vĩnh viễn.' })
    }
    const { doc, error } = await findByIdOr404(req.params.id, { allowDeleted: true })
    if (error) return res.status(error.status).json({ message: error.message })
    if (!canManage(doc, actor)) {
      return res.status(403).json({ message: 'Chỉ chủ sở hữu hoặc quản trị viên mới xóa vĩnh viễn được firmware này.' })
    }
    if (!doc.deletedAt) {
      return res.status(400).json({ message: 'Chỉ xóa vĩnh viễn bản đã chuyển vào thùng rác.' })
    }

    await logActivity({ userId: req.userId, action: 'permanent_delete', firmware: doc, detail: doc.fileName })
    await deleteGridFsFile(doc.fileId)
    await doc.deleteOne()

    return res.json({ ok: true, id: req.params.id, permanent: true })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không xóa vĩnh viễn được firmware.' })
  }
})

router.post('/', requireAuth, canEditFirmware, (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      const message = err.message || 'Upload thất bại.'
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      return res.status(status).json({ message })
    }

    try {
      const actor = await getActor(req)
      const { projectKey, projectName, version, releaseNotes, sha256 } = req.body
      if (!projectKey?.trim()) {
        return res.status(400).json({ message: 'Điền mã device / dự án.' })
      }
      if (!req.file) {
        return res.status(400).json({ message: 'Chọn file .bin để upload.' })
      }

      const key = projectKey.trim()

      const device = await Device.findOne({ deviceId: key, isActive: true })
      if (!device) {
        return res.status(400).json({
          message: `Device ID "${key}" chưa được đăng ký. Tạo thiết bị trước khi upload.`,
        })
      }
      if (!canManageDevice(device, actor)) {
        return res.status(403).json({ message: 'Bạn không có quyền upload cho thiết bị này.' })
      }

      const finalVersion = version?.trim() || (await nextVersionForDevice(key, req.userId))

      const fileId = await uploadBufferToGridFS(req.file)
      const computedSha = crypto.createHash('sha256').update(req.file.buffer).digest('hex')

      const doc = await Firmware.create({
        projectKey: key,
        projectName: (projectName || device.name || key).trim(),
        version: finalVersion,
        fileName: req.file.originalname,
        fileId,
        size: req.file.size,
        sha256: (sha256 || '').trim() || computedSha,
        releaseNotes: (releaseNotes || '').trim(),
        ownerId: req.userId,
      })

      await logActivity({ userId: req.userId, action: 'upload', firmware: doc, detail: req.file.originalname })
      const owners = await ownerMapForRows([doc])
      return res.status(201).json(toDto(doc, owners))
    } catch (e) {
      console.error(e)
      return res.status(500).json({ message: e.message || 'Không lưu được firmware.' })
    }
  })
})

export default router
