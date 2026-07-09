import User from '../models/User.js'

/** Đọc user từ req.userId (sau requireAuth) */
export async function getActor(req) {
  if (!req.userId) return null
  const user = await User.findById(req.userId).select('role email displayName isActive').lean()
  if (!user || user.isActive === false) return null
  return {
    id: req.userId,
    role: user.role || 'editor',
    email: user.email,
    displayName: user.displayName || '',
  }
}

/** Lọc danh sách: admin thấy tất cả, còn lại chỉ firmware của mình */
export function listFilter(actor) {
  if (!actor) return {}
  if (actor.role === 'admin') return {}
  return { ownerId: actor.id }
}

/** Sửa / xóa / upload: admin hoặc chủ sở hữu (editor) */
export function canManage(doc, actor) {
  if (!actor) return false
  if (actor.role === 'viewer') return false
  if (actor.role === 'admin') return true
  const ownerId = doc.ownerId?.toString?.() ?? String(doc.ownerId || '')
  return ownerId === actor.id
}

export function canView(doc, actor) {
  if (!actor) return true
  if (actor.role === 'admin') return true
  const ownerId = doc.ownerId?.toString?.() ?? String(doc.ownerId || '')
  return ownerId === actor.id
}
