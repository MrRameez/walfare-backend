import { Donation } from '../models/Donation.js';
import { DonationRequest } from '../models/DonationRequest.js';
import { Review } from '../models/Review.js';
import { createNotification } from '../services/notification.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { haversineDistanceKm } from '../utils/geo.js';

export const getDashboard = asyncHandler(async (req, res) => {
  await Donation.updateMany(
    {
      status: { $in: ['Available', 'Requested'] },
      pickupDeadline: { $lt: new Date() },
    },
    { $set: { status: 'Expired' } }
  );

  const [requests, availableNearby, reviews, previewDonations] = await Promise.all([
    DonationRequest.find({ receiver: req.user._id })
      .populate({
        path: 'donation',
        populate: { path: 'donor', select: 'name organizationName city accountType' },
      })
      .sort({ createdAt: -1 }),
    Donation.countDocuments({
      status: { $in: ['Available', 'Requested'] },
      quantity: { $gt: 0 },
      city: req.user.city,
    }),
    Review.find({ receiver: req.user._id }).select('donation'),
    Donation.find({ status: { $in: ['Available', 'Requested'] }, quantity: { $gt: 0 } })
      .populate('donor', 'name organizationName city accountType')
      .sort({ pickupDeadline: 1 })
      .limit(6),
  ]);

  const reviewedIds = new Set(reviews.map((r) => String(r.donation)));
  const enrichedRequests = requests.map((r) => {
    const obj = r.toObject();
    obj.alreadyReviewed = obj.donation ? reviewedIds.has(String(obj.donation._id)) : false;
    return obj;
  });

  res.json(
    new ApiResponse(200, {
      stats: {
        availableNearby,
        totalRequests: enrichedRequests.length,
        pendingRequests: enrichedRequests.filter((r) => r.status === 'Pending').length,
        acceptedRequests: enrichedRequests.filter((r) => r.status === 'Accepted').length,
        completedPickups: enrichedRequests.filter((r) => r.status === 'Completed').length,
      },
      requests: enrichedRequests,
      recommendedPreview: previewDonations,
    })
  );
});

export const getAvailableDonations = asyncHandler(async (req, res) => {
  const list = await Donation.find({
    status: { $in: ['Available', 'Requested'] },
    quantity: { $gt: 0 },
    pickupDeadline: { $gt: new Date() },
  })
    .populate('donor', 'name organizationName city accountType')
    .sort({ pickupDeadline: 1 });

  const enriched = list.map((d) => {
    const obj = d.toObject();
    obj.distanceKm = haversineDistanceKm(
      req.user.latitude,
      req.user.longitude,
      obj.latitude,
      obj.longitude
    );
    return obj;
  });

  res.json(new ApiResponse(200, enriched, 'Available donations retrieved'));
});

export const createRequest = asyncHandler(async (req, res) => {
  const { donationId, requestedQuantity, message } = req.validatedBody;

  const donation = await Donation.findById(donationId);
  if (!donation) {
    throw new ApiError(404, 'Donation not found');
  }
  if (new Date(donation.pickupDeadline).getTime() <= Date.now()) {
    donation.status = 'Expired';
    await donation.save();
    throw new ApiError(400, 'This donation pickup deadline has passed');
  }
  if (!['Available', 'Requested'].includes(donation.status) || donation.quantity <= 0) {
    throw new ApiError(400, `This donation is no longer available (${donation.status})`);
  }
  if (String(donation.donor) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot request your own donation');
  }
  if (requestedQuantity > donation.quantity) {
    throw new ApiError(
      400,
      `Requested quantity (${requestedQuantity}) exceeds available quantity (${donation.quantity} ${donation.unit})`
    );
  }

  const duplicate = await DonationRequest.findOne({
    donation: donationId,
    receiver: req.user._id,
    status: { $in: ['Pending', 'Accepted'] },
  });
  if (duplicate) {
    throw new ApiError(409, 'You already have an active request for this donation');
  }

  const record = await DonationRequest.create({
    donation: donationId,
    receiver: req.user._id,
    requestedQuantity,
    message,
    status: 'Pending',
  });

  await Donation.updateOne(
    { _id: donationId, status: 'Available' },
    { $set: { status: 'Requested' } }
  );

  const receiverName = req.user.organizationName || req.user.name;
  const notificationSummary = `${receiverName} requested ${requestedQuantity} ${donation.unit} from "${donation.title}".`;
  const notificationMessage = message
    ? `${notificationSummary} Receiver's message: ${message}`
    : notificationSummary;

  await createNotification({
    user: donation.donor,
    title: 'New pickup request',
    message: notificationMessage,
    type: 'request',
  });

  res.status(201).json(new ApiResponse(201, record, 'Food request submitted to the donor'));
});

export const listMyRequests = asyncHandler(async (req, res) => {
  const [requests, reviews] = await Promise.all([
    DonationRequest.find({ receiver: req.user._id })
      .populate({
        path: 'donation',
        populate: { path: 'donor', select: 'name organizationName city' },
      })
      .sort({ createdAt: -1 }),
    Review.find({ receiver: req.user._id }).select('donation'),
  ]);

  const reviewedIds = new Set(reviews.map((r) => String(r.donation)));
  const enriched = requests.map((r) => {
    const obj = r.toObject();
    obj.alreadyReviewed = obj.donation ? reviewedIds.has(String(obj.donation._id)) : false;
    return obj;
  });

  res.json(new ApiResponse(200, enriched, 'Receiver requests retrieved'));
});

export const cancelRequest = asyncHandler(async (req, res) => {
  const record = await DonationRequest.findById(req.params.id);
  if (!record) throw new ApiError(404, 'Request not found');
  if (String(record.receiver) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only cancel your own requests');
  }
  if (record.status !== 'Pending') {
    throw new ApiError(400, 'Only pending requests can be cancelled');
  }

  record.status = 'Cancelled';
  await record.save();

  const stillPending = await DonationRequest.exists({
    donation: record.donation,
    status: 'Pending',
  });
  if (!stillPending) {
    await Donation.updateOne(
      { _id: record.donation, status: 'Requested', quantity: { $gt: 0 } },
      { $set: { status: 'Available' } }
    );
  }

  res.json(new ApiResponse(200, record, 'Request cancelled'));
});
