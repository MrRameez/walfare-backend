import { Donation } from '../models/Donation.js';
import { chatAssistant, recommendDonations } from '../services/ai.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getCoordsForCity } from '../utils/geo.js';

export const getRecommendations = asyncHandler(async (req, res) => {
  await Donation.updateMany(
    {
      status: { $in: ['Available', 'Requested'] },
      pickupDeadline: { $lt: new Date() },
    },
    { $set: { status: 'Expired' } }
  );

  const available = await Donation.find({
    status: { $in: ['Available', 'Requested'] },
    quantity: { $gt: 0 },
  }).populate('donor', 'name organizationName accountType city');

  const input = { ...req.validatedBody };
  if ((input.latitude == null || input.longitude == null) && input.city) {
    const coords = getCoordsForCity(input.city);
    if (coords) {
      input.latitude = coords.lat;
      input.longitude = coords.lng;
    }
  }

  const result = await recommendDonations(available, input);
  const enriched = result.recommendations
    .map((rec) => {
      const donation = available.find((d) => String(d._id) === String(rec.donationId));
      if (!donation) return null;
      return { ...rec, donation };
    })
    .filter(Boolean);

  res.json(
    new ApiResponse(
      200,
      { summary: result.summary, source: result.source, recommendations: enriched },
      'Recommendations generated'
    )
  );
});

export const postChat = asyncHandler(async (req, res) => {
  const { message, history } = req.validatedBody;
  const available = await Donation.find({
    status: { $in: ['Available', 'Requested'] },
    quantity: { $gt: 0 },
  }).select('city category');

  const result = await chatAssistant(message, history, {
    availableCount: available.length,
    cities: Array.from(new Set(available.map((d) => d.city))),
    categories: Array.from(new Set(available.map((d) => d.category))),
  });

  res.json(new ApiResponse(200, result, 'Chat response generated'));
});
