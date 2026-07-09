import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { body, validationResult } from 'express-validator'
import User from '../models/User.js'
import { requireAuth } from '../middleware/auth.js'
import { toUserDto } from '../lib/userDto.js'

const router = Router()

async function isRegisterAllowed() {
  return process.env.ALLOW_REGISTER === 'true' || (await User.countDocuments()) === 0
}

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

router.get('/config', async (_req, res) => {
  return res.json({ allowRegister: await isRegisterAllowed() })
})

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId).lean()
  if (!user || user.isActive === false) {
    return res.status(401).json({ message: 'Không tìm thấy tài khoản.' })
  }
  return res.json({ user: toUserDto(user) })
})

router.post(
  '/login',
  body('email').trim().isEmail().normalizeEmail(),
  body('password').isLength({ min: 1 }),
  async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Dữ liệu không hợp lệ.', errors: errors.array() })
    }
    const { email, password } = req.body
    const user = await User.findOne({ email })
    if (!user || user.isActive === false || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng.' })
    }
    const token = signToken(user._id.toString())
    return res.json({ token, user: toUserDto(user) })
  },
)

router.post(
  '/register',
  body('email').trim().isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Mật khẩu tối thiểu 8 ký tự.'),
  async (req, res) => {
    if (!(await isRegisterAllowed())) {
      return res.status(403).json({ message: 'Đăng ký đã tắt. Liên hệ quản trị viên.' })
    }
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Dữ liệu không hợp lệ.', errors: errors.array() })
    }
    const { email, password } = req.body
    const exists = await User.findOne({ email })
    if (exists) {
      return res.status(409).json({ message: 'Email đã được dùng.' })
    }
    const isFirst = (await User.countDocuments()) === 0
    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({
      email,
      passwordHash,
      role: isFirst ? 'admin' : 'editor',
      displayName: email.split('@')[0],
    })
    const token = signToken(user._id.toString())
    return res.status(201).json({ token, user: toUserDto(user) })
  },
)

export default router
