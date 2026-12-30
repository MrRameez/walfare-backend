
import { Donation } from '../models/Donation.js';
import { DonationRequest } from '../models/DonationRequest.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getCoordsForCity } from '../utils/geo.js';

const CATEGORY_DEFAULT_IMAGES = {
  Bakery: '/images/donation_bakery_bread.jpg',
  'Fresh Produce': '/images/donation_fresh_produce.jpg',
  'Prepared Meals': '/images/donation_prepared_meals.jpg',
  'Dry Goods': '/images/donation_pantry_staples.jpg',
  Dairy: '/images/donation_pantry_staples.jpg',
  Beverages: '/images/donation_pantry_staples.jpg',
};

const statusIs = (value, expected) =>
  String(value || '').toLowerCase() === expected.toLowerCase();

export const getDashboard = asyncHandler(async (req, res) => {
  // Expire overdue donations
  await Donation.updateMany(
    {
      donor: req.user._id,
      status: {
        $in: [/^available$/i, /^requested$/i],
      },
      pickupDeadline: { $lt: new Date() },
    },
    { $set: { status: 'Expired' } }
  );

  const donations = await Donation.find({
    donor: req.user._id,
  }).sort({ createdAt: -1 });

  const donationIds = donations.map((donation) => donation._id);

  const incomingRequests = await DonationRequest.find({
    donation: { $in: donationIds },
  })
    .populate('donation', 'title unit quantity status')
    .populate('receiver', 'name organizationName phone city')
    .sort({ createdAt: -1 });

  const stats = {
    totalDonations: donations.length,

    available: donations.filter((d) =>
      statusIs(d.status, 'Available')
    ).length,

    requested: donations.filter((d) =>
      statusIs(d.status, 'Requested')
    ).length,

    completed: donations.filter((d) =>
      statusIs(d.status, 'Completed')
    ).length,

    expired: donations.filter((d) =>
      statusIs(d.status, 'Expired')
    ).length,

    pendingRequests: incomingRequests.filter((r) =>
      statusIs(r.status, 'Pending')
    ).length,

    acceptedRequests: incomingRequests.filter((r) =>
      statusIs(r.status, 'Accepted')
    ).length,
  };

  res.json(
    new ApiResponse(
      200,
      {
        stats,
        donations,
        incomingRequests,
      },
      'Donor dashboard retrieved successfully'
    )
  );
});

export const listMyDonations = asyncHandler(async (req, res) => {
  const donations = await Donation.find({
    donor: req.user._id,
  }).sort({ createdAt: -1 });

  res.json(
    new ApiResponse(
      200,
      donations,
      'Donor donations retrieved successfully'
    )
  );
});

export const createDonation = asyncHandler(async (req, res) => {
  const data = req.validatedBody;

  const coords = getCoordsForCity(data.city);

  const donation = await Donation.create({
    ...data,

    donor: req.user._id,

    image:
      data.image ||
      CATEGORY_DEFAULT_IMAGES[data.category] ||
      '/images/donation_prepared_meals.jpg',

    latitude: coords?.lat ?? req.user.latitude ?? null,

    longitude: coords?.lng ?? req.user.longitude ?? null,

    status: 'Available',
  });

  res.status(201).json(
    new ApiResponse(
      201,
      donation,
      'Donation posted successfully'
    )
  );
});

export const updateDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);

  if (!donation) {
    throw new ApiError(404, 'Donation not found');
  }

  if (
    String(donation.donor) !== String(req.user._id) &&
    req.user.role !== 'admin'
  ) {
    throw new ApiError(
      403,
      'You can only update your own donations'
    );
  }

  const updates = { ...req.validatedBody };

  if (updates.city) {
    const coords = getCoordsForCity(updates.city);

    if (coords) {
      updates.latitude = coords.lat;
      updates.longitude = coords.lng;
    }
  }

  Object.assign(donation, updates);

  await donation.save();

  res.json(
    new ApiResponse(
      200,
      donation,
      'Donation updated successfully'
    )
  );
});

export const deleteDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);

  if (!donation) {
    throw new ApiError(404, 'Donation not found');
  }

  if (
    String(donation.donor) !== String(req.user._id) &&
    req.user.role !== 'admin'
  ) {
    throw new ApiError(
      403,
      'You can only delete your own donations'
    );
  }

  const activeAccepted = await DonationRequest.exists({
    donation: donation._id,

    status: {
      $in: [/^accepted$/i, /^completed$/i],
    },
  });

  if (activeAccepted && req.user.role !== 'admin') {
    throw new ApiError(
      400,
      'Donations with accepted or completed pickups cannot be deleted'
    );
  }

  await donation.deleteOne();

  await DonationRequest.deleteMany({
    donation: donation._id,
  });

  res.json(
    new ApiResponse(
      200,
      null,
      'Donation deleted successfully'
    )
  );
});
