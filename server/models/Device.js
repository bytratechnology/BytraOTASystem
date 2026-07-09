import mongoose from 'mongoose'

const deviceSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 64,
    },
    name: { type: String, default: '', trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

deviceSchema.index({ ownerId: 1, createdAt: -1 })
deviceSchema.index({ isActive: 1 })

export default mongoose.models.Device || mongoose.model('Device', deviceSchema)
