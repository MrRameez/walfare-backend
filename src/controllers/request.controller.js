
import mongoose from 'mongoose';
import { Donation } from '../models/Donation.js';
import { DonationRequest } from '../models/DonationRequest.js';
import { createNotification } from '../services/notification.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const isStatus = (value, expected) =>
  String(value || '').toLowerCase() === expected.toLowerCase();

export const listRequests = asyncHandler(async (req, res) => {
  let query = {};

  if (req.user.role === 'receiver') {
    query = { receiver: req.user._id };
  } else if (req.user.role === 'donor') {
    const myDonationIds = await Donation.find({
      donor: req.user._id,
    }).distinct('_id');

    query = { donation: { $in: myDonationIds } };
  }

  const list = await DonationRequest.find(query)
    .populate('donation', 'title unit quantity status city')
    .populate('receiver', 'name organizationName city phone')
    .sort({ createdAt: -1 });

  res.json(
    new ApiResponse(200, list, 'Requests retrieved successfully')
  );
});

export const acceptRequest = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession().catch(() => null);

  const runAccept = async (activeSession) => {
    const opts = activeSession ? { session: activeSession } : {};

    const record = await DonationRequest.findById(
      req.params.id,
      null,
      opts
    );

    if (!record) {
      throw new ApiError(404, 'Request not found');
    }

    if (!isStatus(record.status, 'Pending')) {
      throw new ApiError(400, 'Only pending requests can be accepted');
    }

    const donation = await Donation.findById(
      record.donation,
      null,
      opts
    );

    if (!donation) {
      throw new ApiError(404, 'Donation not found');
    }

    if (
      String(donation.donor) !== String(req.user._id) &&
      req.user.role !== 'admin'
    ) {
      throw new ApiError(403, 'Not authorized to manage this request');
    }

    // Check donation availability and quantity
    const updatedDonation = await Donation.findOneAndUpdate(
      {
        _id: donation._id,
        quantity: { $gte: record.requestedQuantity },
        status: { $in: [/^Available$/i, /^Requested$/i] },
      },
      {
        $inc: { quantity: -record.requestedQuantity },
      },
      {
        new: true,
        ...opts,
      }
    );

    if (!updatedDonation) {
      throw new ApiError(
        400,
        'Insufficient remaining quantity to accept this request'
      );
    }

    updatedDonation.status =
      updatedDonation.quantity === 0 ? 'Accepted' : 'Available';

    await updatedDonation.save(opts);

    record.status = 'Accepted';
    await record.save(opts);

    await createNotification({
      user: record.receiver,
      title: 'Pickup request accepted',
      message: `Your request for ${record.requestedQuantity} ${updatedDonation.unit} of "${updatedDonation.title}" is approved. Pickup at ${updatedDonation.pickupAddress}, ${updatedDonation.city}.`,
      type: 'status',
    });

    return record;
  };

  try {
    let result;

    if (session) {
      try {
        await session.withTransaction(async () => {
          result = await runAccept(session);
        });
      } catch (txErr) {
        const unsupported =
          txErr.code === 20 ||
          txErr.message?.includes('Transaction numbers');

        if (unsupported) {
          result = await runAccept(null);
        } else {
          throw txErr;
        }
      }
    } else {
      result = await runAccept(null);
    }

    res.json(
      new ApiResponse(
        200,
        result,
        'Request accepted and quantity reserved'
      )
    );
  } finally {
    if (session) {
      await session.endSession();
    }
  }
});

export const rejectRequest = asyncHandler(async (req, res) => {
  const record = await DonationRequest.findById(req.params.id);

  if (!record) {
    throw new ApiError(404, 'Request not found');
  }

  if (!isStatus(record.status, 'Pending')) {
    throw new ApiError(400, 'Only pending requests can be rejected');
  }

  const donation = await Donation.findById(record.donation);

  if (!donation) {
    throw new ApiError(404, 'Associated donation not found');
  }

  if (
    String(donation.donor) !== String(req.user._id) &&
    req.user.role !== 'admin'
  ) {
    throw new ApiError(403, 'Not authorized to manage this request');
  }

  record.status = 'Rejected';
  await record.save();

  const otherPending = await DonationRequest.exists({
    donation: donation._id,
    status: /^Pending$/i,
  });

  if (
    !otherPending &&
    donation.quantity > 0 &&
    isStatus(donation.status, 'Requested')
  ) {
    donation.status = 'Available';
    await donation.save();
  }

  await createNotification({
    user: record.receiver,
    title: 'Pickup request declined',
    message: `Your request for "${donation.title}" could not be fulfilled.`,
    type: 'status',
  });

  res.json(
    new ApiResponse(200, record, 'Request rejected successfully')
  );
});

export const completeRequest = asyncHandler(async (req, res) => {
  const record = await DonationRequest.findById(req.params.id);

  if (!record) {
    throw new ApiError(404, 'Request not found');
  }

  if (!isStatus(record.status, 'Accepted')) {
    throw new ApiError(
      400,
      'Only accepted requests can be marked completed'
    );
  }

  const donation = await Donation.findById(record.donation);

  if (!donation) {
    throw new ApiError(404, 'Associated donation not found');
  }

  if (
    String(donation.donor) !== String(req.user._id) &&
    req.user.role !== 'admin'
  ) {
    throw new ApiError(
      403,
      'Not authorized to complete this request'
    );
  }

  record.status = 'Completed';
  await record.save();

  const openRequests = await DonationRequest.exists({
    donation: donation._id,
    status: { $in: [/^Pending$/i, /^Accepted$/i] },
  });

  if (!openRequests && donation.quantity === 0) {
    donation.status = 'Completed';
    await donation.save();
  }

  await createNotification({
    user: record.receiver,
    title: 'Pickup completed',
    message: `Thank you! Pickup for "${donation.title}" is complete. You can now submit a review.`,
    type: 'review',
  });

  res.json(
    new ApiResponse(
      200,
      record,
      'Pickup marked completed successfully'
    )
  );
});
