import mongoose from 'mongoose';

const donationRequestSchema = new mongoose.Schema(
  {
    donation: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', required: true, index: true },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestedQuantity: { type: Number, required: true, min: 1, max: 10000 },
    message: { type: String, default: '', trim: true, maxlength: 600 },
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Rejected', 'Cancelled', 'Completed'],
      default: 'Pending',
      index: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate active (Pending or Accepted) requests by the same receiver for the same donation
donationRequestSchema.index(
  { donation: 1, receiver: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['Pending', 'Accepted'] } },
  }
);

export const DonationRequest = mongoose.model('DonationRequest', donationRequestSchema);
