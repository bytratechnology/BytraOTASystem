import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, default: '', trim: true, maxlength: 80 },
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    bio: { type: String, default: '', trim: true, maxlength: 500 },
    role: {
      type: String,
      enum: ['admin', 'editor', 'viewer'],
      default: 'editor',
    },
    isActive: { type: Boolean, default: true },
    avatarFileId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
)

export default mongoose.models.User || mongoose.model('User', userSchema)
