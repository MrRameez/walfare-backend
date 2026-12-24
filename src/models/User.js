import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    password: { type: String, required: true, select: false },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    role: {
      type: String,
      enum: ['donor', 'receiver', 'admin'],
      default: 'donor',
      index: true,
    },
    organizationName: { type: String, default: '', trim: true, maxlength: 160 },
    accountType: { type: String, default: 'Individual', trim: true, maxlength: 80 },
    address: { type: String, required: true, trim: true, maxlength: 240 },
    city: { type: String, required: true, trim: true, maxlength: 80, index: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    isBlocked: { type: Boolean, default: false, index: true },
    isEmailVerified: { type: Boolean, default: false },
    refreshTokenHash: { type: String, default: null, select: false },
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpiresAt: { type: Date, default: null, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.refreshTokenHash;
        delete ret.resetTokenHash;
        delete ret.resetTokenExpiresAt;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, city: 1 });
userSchema.index({ name: 'text', email: 'text', organizationName: 'text' });

export const User = mongoose.model('User', userSchema);
