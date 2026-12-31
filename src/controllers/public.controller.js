import { ContactMessage } from '../models/ContactMessage.js';
import { Donation } from '../models/Donation.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isValidEmail, sanitizeString } from '../utils/sanitize.js';

export const submitContact = asyncHandler(async (req, res) => {
  const name = sanitizeString(req.body?.name, 120);
  const email = sanitizeString(req.body?.email, 160).toLowerCase();
  const subject = sanitizeString(req.body?.subject, 160) || 'General inquiry';
  const message = sanitizeString(req.body?.message, 2000);

  if (!name || !isValidEmail(email) || !message) {
    throw new ApiError(400, 'Please provide your name, a valid email, and a message');
  }

  const saved = await ContactMessage.create({ name, email, subject, message });
  res.status(201).json(
    new ApiResponse(201, { id: saved._id }, 'Message received. Our team will follow up shortly.')
  );
});

export const getPublicStats = asyncHandler(async (_req, res) => {
  const [
    totalDonors,
    totalReceivers,
    totalDonations,
    availableDonations,
    completedDonations,
    cities,
    ratingAgg,
  ] = await Promise.all([
    User.countDocuments({ role: 'donor' }),
    User.countDocuments({ role: 'receiver' }),
    Donation.countDocuments(),
    Donation.countDocuments({
      status: { $in: ['Available', 'Requested'] },
      quantity: { $gt: 0 },
    }),
    Donation.countDocuments({ status: 'Completed' }),
    Donation.distinct('city'),
    Review.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' } } }]),
  ]);

  res.json(
    new ApiResponse(200, {
      totalDonors,
      totalReceivers,
      totalDonations,
      availableDonations,
      completedDonations,
      citiesCovered: cities.length,
      avgRating: ratingAgg[0]?.avg ? Math.round(ratingAgg[0].avg * 10) / 10 : 5,
    })
  );
});

export const getPublicReviews = asyncHandler(async (_req, res) => {
  const reviews = await Review.find()
    .populate('receiver', 'name organizationName')
    .populate('donor', 'name organizationName')
    .populate('donation', 'title')
    .sort({ createdAt: -1 })
    .limit(6);

  res.json(new ApiResponse(200, reviews, 'Public reviews fetched'));
});
