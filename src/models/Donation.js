import mongoose from 'mongoose';

const donationSchema = new mongoose.Schema(
  {
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    category: {
      type: String,
      required: true,
      enum: ['Fresh Produce', 'Bakery', 'Prepared Meals', 'Dry Goods', 'Dairy', 'Beverages'],
      index: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 1500 },
    quantity: { type: Number, required: true, min: 0, max: 10000 },
    unit: { type: String, default: 'meals', trim: true, maxlength: 40 },
    foodType: { type: String, default: 'Mixed', trim: true, maxlength: 60 },
    image: { type: String, default: '', trim: true, maxlength: 500 },
    pickupAddress: { type: String, required: true, trim: true, maxlength: 240 },
    city: { type: String, required: true, trim: true, maxlength: 80, index: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    pickupDeadline: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['Available', 'Requested', 'Accepted', 'Picked Up', 'Completed', 'Expired', 'Cancelled'],
      default: 'Available',
      index: true,
    },
  },
  { timestamps: true }
);

donationSchema.index({ status: 1, city: 1, pickupDeadline: 1 });
donationSchema.index({ status: 1, category: 1 });
donationSchema.index({ title: 'text', description: 'text' });

export const Donation = mongoose.model('Donation', donationSchema);
