import mongoose from 'mongoose'

const activityLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    userEmail: { type: String, default: '' },
    userName: { type: String, default: '' },
    action: {
      type: String,
      enum: [
        'upload',
        'update',
        'soft_delete',
        'restore',
        'permanent_delete',
        'device_create',
        'device_update',
        'device_delete',
      ],
      required: true,
    },
    firmwareId: { type: mongoose.Schema.Types.ObjectId, ref: 'Firmware', default: null },
    projectKey: { type: String, default: '', trim: true },
    version: { type: String, default: '', trim: true },
    detail: { type: String, default: '' },
  },
  { timestamps: true },
)

activityLogSchema.index({ createdAt: -1 })
activityLogSchema.index({ userId: 1, createdAt: -1 })
activityLogSchema.index({ projectKey: 1, createdAt: -1 })

export default mongoose.models.ActivityLog || mongoose.model('ActivityLog', activityLogSchema)
