import { Router } from 'express'
import bcrypt from 'bcryptjs'
import multer from 'multer'
import mongoose from 'mongoose'
import { GridFSBucket } from 'mongodb'
import { body, validationResult } from 'express-validator'
import User from '../models/User.js'
import { requireAuth } from '../middleware/auth.js'
import { requireRole } from '../middleware/requireRole.js'
import { ROLES, toUserDto } from '../lib/userDto.js'

const router = Router()

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype)
    cb(ok ? null : new Error('Chỉ chấp nhận ảnh JPG, PNG, WebP, GIF.'), ok)
  },
})

function getAvatarBucket() {
  if (!mongoose.connection.db) throw new Error('MongoDB chưa kết nối')
  return new GridFSBucket(mongoose.connection.db, { bucketName: 'avatars' })
}

async function deleteAvatarFile(fileId) {
  if (!fileId) return
  try {
    await getAvatarBucket().delete(fileId)
  } catch (err) {
    console.warn('Avatar delete:', err.message)
  }
}

async function uploadAvatarBuffer(buffer, filename, contentType) {
  const bucket = getAvatarBucket()
  return new Promise((resolve, reject) => {
    const stream = bucket.openUploadStream(filename, {
      contentType,
      metadata: { uploadedAt: new Date().toISOString() },
    })
    stream.on('error', reject)
    stream.on('finish', () => resolve(stream.id))
    stream.end(buffer)
  })
}

/** Hồ sơ của tôi */
router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId).lean()
  if (!user || user.isActive === false) {
    return res.status(401).json({ message: 'Không tìm thấy tài khoản.' })
  }
  return res.json({ user: toUserDto(user) })
})

/** Cập nhật thông tin cá nhân */
router.patch(
  '/me',
  requireAuth,
  body('displayName').optional().trim().isLength({ max: 80 }),
  body('phone').optional().trim().isLength({ max: 20 }),
  body('bio').optional().trim().isLength({ max: 500 }),
  async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Dữ liệu không hợp lệ.', errors: errors.array() })
    }
    const user = await User.findById(req.userId)
    if (!user || user.isActive === false) {
      return res.status(401).json({ message: 'Không tìm thấy tài khoản.' })
    }
    const { displayName, phone, bio } = req.body
    if (displayName !== undefined) user.displayName = displayName.trim()
    if (phone !== undefined) user.phone = phone.trim()
    if (bio !== undefined) user.bio = bio.trim()
    await user.save()
    return res.json({ user: toUserDto(user) })
  },
)

/** Đổi mật khẩu */
router.put(
  '/me/password',
  requireAuth,
  body('currentPassword').isLength({ min: 1 }),
  body('newPassword').isLength({ min: 8 }).withMessage('Mật khẩu mới tối thiểu 8 ký tự.'),
  async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array()[0]?.msg || 'Dữ liệu không hợp lệ.' })
    }
    const user = await User.findById(req.userId)
    if (!user) return res.status(401).json({ message: 'Không tìm thấy tài khoản.' })

    const { currentPassword, newPassword } = req.body
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(400).json({ message: 'Mật khẩu hiện tại không đúng.' })
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10)
    await user.save()
    return res.json({ ok: true, message: 'Đã đổi mật khẩu.' })
  },
)

/** Upload avatar */
router.post('/me/avatar', requireAuth, (req, res) => {
  avatarUpload.single('avatar')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Upload avatar thất bại.' })
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Chọn ảnh đại diện.' })
    }
    try {
      const user = await User.findById(req.userId)
      if (!user) return res.status(401).json({ message: 'Không tìm thấy tài khoản.' })

      const ext = req.file.mimetype.split('/')[1] || 'jpg'
      const fileId = await uploadAvatarBuffer(req.file.buffer, `avatar-${user._id}.${ext}`, req.file.mimetype)
      if (user.avatarFileId) await deleteAvatarFile(user.avatarFileId)
      user.avatarFileId = fileId
      await user.save()
      return res.json({ user: toUserDto(user) })
    } catch (e) {
      console.error(e)
      return res.status(500).json({ message: 'Không lưu được avatar.' })
    }
  })
})

/** Xóa avatar */
router.delete('/me/avatar', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId)
  if (!user) return res.status(401).json({ message: 'Không tìm thấy tài khoản.' })
  if (user.avatarFileId) {
    await deleteAvatarFile(user.avatarFileId)
    user.avatarFileId = null
    await user.save()
  }
  return res.json({ user: toUserDto(user) })
})

/** Lấy avatar (public cho user đã đăng nhập hoặc public read) */
router.get('/:id/avatar', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'ID không hợp lệ.' })
    }
    const user = await User.findById(req.params.id).select('avatarFileId').lean()
    if (!user?.avatarFileId) {
      return res.status(404).json({ message: 'Chưa có avatar.' })
    }
    const bucket = getAvatarBucket()
    const download = bucket.openDownloadStream(user.avatarFileId)
    download.on('error', () => {
      if (!res.headersSent) res.status(404).json({ message: 'File avatar không tồn tại.' })
    })
    download.on('file', (file) => {
      if (file.contentType) res.setHeader('Content-Type', file.contentType)
      res.setHeader('Cache-Control', 'public, max-age=3600')
    })
    download.pipe(res)
  } catch (err) {
    console.error(err)
    if (!res.headersSent) res.status(500).json({ message: 'Lỗi tải avatar.' })
  }
})

/** Danh sách người dùng — admin */
router.get('/', requireAuth, requireRole('admin'), async (_req, res) => {
  const rows = await User.find().sort({ createdAt: -1 }).lean()
  return res.json(rows.map(toUserDto))
})

/** Cập nhật người dùng — admin */
router.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  body('role').optional().isIn(ROLES),
  body('displayName').optional().trim().isLength({ max: 80 }),
  body('isActive').optional().isBoolean(),
  async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Dữ liệu không hợp lệ.' })
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'ID không hợp lệ.' })
    }
    const user = await User.findById(req.params.id)
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng.' })

    if (req.params.id === req.userId && req.body.isActive === false) {
      return res.status(400).json({ message: 'Không thể tự vô hiệu hóa tài khoản của mình.' })
    }
    if (req.params.id === req.userId && req.body.role && req.body.role !== 'admin') {
      return res.status(400).json({ message: 'Không thể tự hạ quyền admin của mình.' })
    }

    const { role, displayName, isActive } = req.body
    if (role !== undefined) user.role = role
    if (displayName !== undefined) user.displayName = displayName.trim()
    if (isActive !== undefined) user.isActive = isActive

    await user.save()
    return res.json({ user: toUserDto(user) })
  },
)

export default router
