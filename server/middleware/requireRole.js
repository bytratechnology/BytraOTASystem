import User from '../models/User.js'

export function requireRole(...roles) {
  return async (req, res, next) => {
    try {
      const user = await User.findById(req.userId).select('role isActive').lean()
      if (!user || user.isActive === false) {
        return res.status(403).json({ message: 'Tài khoản không có quyền truy cập.' })
      }
      const role = user.role || 'editor'
      if (!roles.includes(role)) {
        return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này.' })
      }
      req.userRole = role
      next()
    } catch (err) {
      console.error(err)
      return res.status(500).json({ message: 'Lỗi kiểm tra quyền.' })
    }
  }
}
