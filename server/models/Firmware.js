import mongoose from 'mongoose'

const firmwareSchema = new mongoose.Schema(
  {
    projectKey: { type: String, required: true, trim: true },
    projectName: { type: String, default: '', trim: true },
    version: { type: String, required: true, trim: true },
    fileName: { type: String, required: true, trim: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    size: { type: Number, default: 0 },
    sha256: { type: String, default: '' },
    releaseNotes: { type: String, default: '' },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
)

firmwareSchema.index({ ownerId: 1, projectKey: 1, deletedAt: 1, createdAt: -1 })
firmwareSchema.index({ projectKey: 1, deletedAt: 1, createdAt: -1 })
firmwareSchema.index({ deletedAt: 1, createdAt: -1 })

export default mongoose.models.Firmware || mongoose.model('Firmware', firmwareSchema)
