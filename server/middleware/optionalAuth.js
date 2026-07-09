import jwt from 'jsonwebtoken'

/** Gắn req.userId nếu có token hợp lệ — không trả lỗi khi thiếu token */
export function optionalAuth(req, _res, next) {
  const header = req.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return next()
  try {
    const secret = process.env.JWT_SECRET
    if (!secret) return next()
    const payload = jwt.verify(token, secret)
    req.userId = payload.sub
  } catch {
    /* token hết hạn / sai — coi như khách */
  }
  next()
}
