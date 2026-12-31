
import { Donation } from '../models/Donation.js';
import { Review } from '../models/Review.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { haversineDistanceKm } from '../utils/geo.js';
import { escapeRegex, sanitizeString } from '../utils/sanitize.js';

export const listDonations = asyncHandler(async (req, res) => {
  const now = new Date();

  // Expire overdue donations
  await Donation.updateMany(
    {
      status: { $in: ['Available', 'Requested', 'available', 'requested'] },
      pickupDeadline: { $lt: now },
    },
    { $set: { status: 'Expired' } }
  );

  const search = sanitizeString(req.query.search, 120);
  const category = sanitizeString(req.query.category, 60);
  const city = sanitizeString(req.query.city, 80);
  const status = sanitizeString(req.query.status, 40);

  const maxDistance = req.query.maxDistance
    ? Number(req.query.maxDistance)
    : null;

  const hasLat = req.query.lat !== undefined && req.query.lat !== '';
  const hasLng = req.query.lng !== undefined && req.query.lng !== '';

  const lat = hasLat ? Number(req.query.lat) : null;
  const lng = hasLng ? Number(req.query.lng) : null;

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

  const query = {};

  // Status filtering
  // The receiver workflow treats Requested donations as still requestable
  // while they have remaining quantity. Therefore the public "Available"
  // filter must include both Available and Requested listings.
  if (!status || status.toLowerCase() === 'available') {
    query.status = {
      $in: ['Available', 'available', 'Requested', 'requested'],
    };
    query.quantity = { $gt: 0 };
  } else if (status.toLowerCase() === 'requested') {
    query.status = { $in: ['Requested', 'requested'] };
    query.quantity = { $gt: 0 };
  } else if (status.toLowerCase() === 'all') {
    // No status constraint: include completed/expired records when the user
    // explicitly selects "All statuses". Other filters still apply.
  } else {
    query.status = {
      $regex: `^${escapeRegex(status)}$`,
      $options: 'i',
    };
  }

  // Category filtering
  if (category && category.toLowerCase() !== 'all') {
    query.category = {
      $regex: `^${escapeRegex(category)}$`,
      $options: 'i',
    };
  }

  // City filtering
  if (city && city.toLowerCase() !== 'all') {
    query.city = {
      $regex: `^${escapeRegex(city)}$`,
      $options: 'i',
    };
  }

  // Search filtering
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');

    query.$or = [
      { title: regex },
      { description: regex },
      { city: regex },
      { category: regex },
    ];
  }

  const skip = (page - 1) * limit;

  const [docs, total, cities, categories] = await Promise.all([
    Donation.find(query)
      .populate('donor', 'name organizationName accountType city')
      .sort({ pickupDeadline: 1 })
      .skip(skip)
      .limit(limit),

    Donation.countDocuments(query),

    Donation.distinct('city'),

    Donation.distinct('category'),
  ]);

  let items = docs.map((donation) => {
    const obj = donation.toObject();

    obj.distanceKm = haversineDistanceKm(
      lat,
      lng,
      obj.latitude,
      obj.longitude
    );

    return obj;
  });

  // Distance filtering
  if (
    Number.isFinite(maxDistance) &&
    maxDistance > 0 &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    items = items.filter(
      (donation) =>
        donation.distanceKm !== null &&
        donation.distanceKm <= maxDistance
    );
  }

  res.json(
    new ApiResponse(
      200,
      {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        filters: {
          cities: cities.sort(),
          categories: categories.sort(),
        },
      },
      'Donations retrieved successfully'
    )
  );
});

export const getDonationById = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id).populate(
    'donor',
    'name organizationName accountType city phone'
  );

  if (!donation) {
    throw new ApiError(404, 'Donation listing not found');
  }

  const donorReviews = await Review.find({
    donor: donation.donor._id,
  })
    .populate('receiver', 'name organizationName')
    .sort({ createdAt: -1 })
    .limit(4);

  res.json(
    new ApiResponse(
      200,
      {
        ...donation.toObject(),
        donorReviews,
      },
      'Donation details retrieved successfully'
    )
  );
});
