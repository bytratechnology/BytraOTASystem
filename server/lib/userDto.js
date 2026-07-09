export const ROLES = ['admin', 'editor', 'viewer']

export const ROLE_LABELS = {
  admin: 'Quản trị viên',
  editor: 'Biên tập viên',
  viewer: 'Chỉ xem',
}

export function toUserDto(user) {
  if (!user) return null
  const id = user._id?.toString?.() ?? user.id
  return {
    id,
    email: user.email,
    displayName: user.displayName || '',
    phone: user.phone || '',
    bio: user.bio || '',
    role: user.role || 'editor',
    roleLabel: ROLE_LABELS[user.role] || ROLE_LABELS.editor,
    isActive: user.isActive !== false,
    hasAvatar: Boolean(user.avatarFileId),
    avatarUrl: user.avatarFileId ? `/api/users/${id}/avatar` : null,
    createdAt: user.createdAt?.toISOString?.() ?? user.createdAt,
    updatedAt: user.updatedAt?.toISOString?.() ?? user.updatedAt,
  }
}
