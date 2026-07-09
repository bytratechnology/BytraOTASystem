import ActivityLog from '../models/ActivityLog.js'
import User from '../models/User.js'

export async function logActivity({ userId, action, firmware, detail = '' }) {
  try {
    let userEmail = ''
    let userName = ''
    if (userId) {
      const u = await User.findById(userId).select('email displayName').lean()
      userEmail = u?.email || ''
      userName = u?.displayName || ''
    }
    await ActivityLog.create({
      userId: userId || null,
      userEmail,
      userName,
      action,
      firmwareId: firmware?._id || firmware?.id || null,
      projectKey: firmware?.projectKey || '',
      version: firmware?.version || '',
      detail,
    })
  } catch (err) {
    console.warn('Activity log:', err.message)
  }
}

export const ACTION_LABELS = {
  upload: 'Upload firmware',
  update: 'Cập nhật metadata',
  soft_delete: 'Chuyển vào thùng rác',
  restore: 'Khôi phục',
  permanent_delete: 'Xóa vĩnh viễn',
  device_create: 'Tạo Device ID',
  device_update: 'Cập nhật thiết bị',
  device_delete: 'Xóa Device ID',
}
