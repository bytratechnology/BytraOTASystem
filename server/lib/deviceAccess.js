import User from '../models/User.js'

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

export function listFilter(actor) {
  if (!actor) return {}
  if (actor.role === 'admin') return {}
  return { ownerId: actor.id }
}

export function canManageDevice(doc, actor) {
  if (!actor) return false
  if (actor.role === 'viewer') return false
  if (actor.role === 'admin') return true
  const ownerId = doc.ownerId?.toString?.() ?? String(doc.ownerId || '')
  return ownerId === actor.id
}

export function canViewDevice(doc, actor) {
  if (!actor) return false
  if (actor.role === 'admin') return true
  const ownerId = doc.ownerId?.toString?.() ?? String(doc.ownerId || '')
  return ownerId === actor.id
}

export const DEVICE_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function normalizeDeviceId(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
}
