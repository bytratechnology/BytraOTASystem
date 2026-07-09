import { Router } from 'express'
import mongoose from 'mongoose'
import Device from '../models/Device.js'
import Firmware from '../models/Firmware.js'
import User from '../models/User.js'
import { requireAuth } from '../middleware/auth.js'
import { requireRole } from '../middleware/requireRole.js'
import {
  canManageDevice,
  canViewDevice,
  DEVICE_ID_RE,
  getActor,
  listFilter,
  normalizeDeviceId,
} from '../lib/deviceAccess.js'
import { logActivity } from '../lib/activityLog.js'

const router = Router()
const canEdit = requireRole('admin', 'editor')

async function ownerMap(ids) {
  const unique = [...new Set(ids.filter(Boolean))]
  if (!unique.length) return {}
  const users = await User.find({ _id: { $in: unique } }).select('email displayName').lean()
  const map = {}
  for (const u of users) map[u._id.toString()] = { email: u.email, displayName: u.displayName }
  return map
}

async function latestFirmwareMap(deviceIds) {
  if (!deviceIds.length) return {}
  const rows = await Firmware.find({ projectKey: { $in: deviceIds }, deletedAt: null })
    .sort({ createdAt: -1 })
    .lean()
  const map = {}
  for (const f of rows) {
    if (!map[f.projectKey]) map[f.projectKey] = f
  }
  return map
}

function toDto(doc, owners = {}, fwMap = {}) {
  const ownerId = doc.ownerId?.toString?.() ?? doc.ownerId
  const owner = owners[ownerId]
  const latest = fwMap[doc.deviceId]
  return {
    id: doc._id.toString(),
    deviceId: doc.deviceId,
    name: doc.name || doc.deviceId,
    description: doc.description || '',
    ownerId,
    ownerEmail: owner?.email || null,
    ownerName: owner?.displayName || null,
    isActive: doc.isActive !== false,
    latestVersion: latest?.version || null,
    latestFirmwareAt: latest?.createdAt?.toISOString?.() ?? latest?.createdAt ?? null,
    firmwareCount: 0,
    otaLatestPath: `/api/firmware/latest?device=${encodeURIComponent(doc.deviceId)}`,
    otaDownloadPath: `/api/firmware/download?device=${encodeURIComponent(doc.deviceId)}`,
    createdAt: doc.createdAt?.toISOString?.() ?? doc.createdAt,
    updatedAt: doc.updatedAt?.toISOString?.() ?? doc.updatedAt,
  }
}

/** Danh sách Device ID đã đăng ký */
router.get('/', requireAuth, async (req, res) => {
  try {
    const actor = await getActor(req)
    const filter = listFilter(actor)
    if (req.query.active === 'true') filter.isActive = true

    const rows = await Device.find(filter).sort({ createdAt: -1 }).lean()
    const owners = await ownerMap(rows.map((r) => r.ownerId?.toString?.()))
    const fwMap = await latestFirmwareMap(rows.map((r) => r.deviceId))

    const counts = await Firmware.aggregate([
      { $match: { deletedAt: null, projectKey: { $in: rows.map((r) => r.deviceId) } } },
      { $group: { _id: '$projectKey', count: { $sum: 1 } } },
    ])
    const countMap = Object.fromEntries(counts.map((c) => [c._id, c.count]))

    return res.json(
      rows.map((r) => {
        const dto = toDto(r, owners, fwMap)
        dto.firmwareCount = countMap[r.deviceId] || 0
        return dto
      }),
    )
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không lấy được danh sách thiết bị.' })
  }
})

/** Tạo Device ID mới */
router.post('/', requireAuth, canEdit, async (req, res) => {
  try {
    const actor = await getActor(req)
    const deviceId = normalizeDeviceId(req.body.deviceId)
    const { name, description } = req.body

    if (!deviceId) {
      return res.status(400).json({ message: 'Nhập Device ID.' })
    }
    if (!DEVICE_ID_RE.test(deviceId)) {
      return res.status(400).json({
        message: 'Device ID chỉ gồm chữ thường, số và dấu gạch ngang (vd: bytrakit-access-control).',
      })
    }

    const exists = await Device.findOne({ deviceId }).lean()
    if (exists) {
      return res.status(409).json({ message: `Device ID "${deviceId}" đã tồn tại.` })
    }

    const doc = await Device.create({
      deviceId,
      name: (name || deviceId).trim(),
      description: (description || '').trim(),
      ownerId: req.userId,
    })

    await logActivity({
      userId: req.userId,
      action: 'device_create',
      firmware: { projectKey: deviceId, version: '-' },
      detail: doc.name,
    })

    const owners = await ownerMap([req.userId])
    return res.status(201).json(toDto(doc, owners, {}))
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không tạo được thiết bị.' })
  }
})

/** Cập nhật thiết bị */
router.patch('/:id', requireAuth, canEdit, async (req, res) => {
  try {
    const actor = await getActor(req)
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'ID không hợp lệ.' })
    }
    const doc = await Device.findById(req.params.id)
    if (!doc) return res.status(404).json({ message: 'Không tìm thấy thiết bị.' })
    if (!canManageDevice(doc, actor)) {
      return res.status(403).json({ message: 'Bạn không có quyền sửa thiết bị này.' })
    }

    const { name, description, isActive } = req.body
    if (name !== undefined) doc.name = String(name).trim()
    if (description !== undefined) doc.description = String(description).trim()
    if (isActive !== undefined) doc.isActive = Boolean(isActive)

    await doc.save()
    await logActivity({
      userId: req.userId,
      action: 'device_update',
      firmware: { projectKey: doc.deviceId, version: '-' },
      detail: doc.name,
    })

    const owners = await ownerMap([doc.ownerId?.toString?.()])
    const fwMap = await latestFirmwareMap([doc.deviceId])
    return res.json(toDto(doc, owners, fwMap))
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không cập nhật được thiết bị.' })
  }
})

/** Xóa thiết bị (chỉ khi không còn firmware active) */
router.delete('/:id', requireAuth, canEdit, async (req, res) => {
  try {
    const actor = await getActor(req)
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'ID không hợp lệ.' })
    }
    const doc = await Device.findById(req.params.id)
    if (!doc) return res.status(404).json({ message: 'Không tìm thấy thiết bị.' })
    if (!canManageDevice(doc, actor)) {
      return res.status(403).json({ message: 'Bạn không có quyền xóa thiết bị này.' })
    }

    const fwCount = await Firmware.countDocuments({ projectKey: doc.deviceId, deletedAt: null })
    if (fwCount > 0) {
      return res.status(400).json({
        message: `Thiết bị còn ${fwCount} bản firmware. Xóa hoặc chuyển firmware vào thùng rác trước.`,
      })
    }

    await logActivity({
      userId: req.userId,
      action: 'device_delete',
      firmware: { projectKey: doc.deviceId, version: '-' },
      detail: doc.name,
    })
    await doc.deleteOne()
    return res.json({ ok: true, id: req.params.id })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không xóa được thiết bị.' })
  }
})

export default router
