import { Donation } from '../models/Donation.js';
import { DonationRequest } from '../models/DonationRequest.js';
import { Review } from '../models/Review.js';
import { createNotification } from '../services/notification.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createReview = asyncHandler(async (req, res) => {
  const { donationId, rating, comment } = req.validatedBody;

  const completed = await DonationRequest.exists({
    donation: donationId,
    receiver: req.user._id,
    status: 'Completed',
  });
  if (!completed) {
    throw new ApiError(400, 'You can only review donations after a completed pickup');
  }

  const donation = await Donation.findById(donationId);
  if (!donation) throw new ApiError(404, 'Donation not found');

  const review = await Review.create({
    donor: donation.donor,
    receiver: req.user._id,
    donation: donationId,
    rating,
    comment,
  });

  await createNotification({
    user: donation.donor,
    title: 'New community review',
    message: `${req.user.organizationName || req.user.name} left a ${rating}/5 review on "${donation.title}".`,
    type: 'review',
  });

  res.status(201).json(new ApiResponse(201, review, 'Review submitted successfully'));
});
