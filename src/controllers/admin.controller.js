
import { ContactMessage } from '../models/ContactMessage.js';
import { Donation } from '../models/Donation.js';
import { DonationRequest } from '../models/DonationRequest.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex, sanitizeString } from '../utils/sanitize.js';

export const getDashboard = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    totalDonors,
    totalReceivers,
    totalDonations,
    completedDonations,
    pendingRequests,
    expiredDonations,
    recentDonations,
    recentRequests,
    contactMessages,
    recentContacts,
  ] = await Promise.all([
    User.countDocuments(),

    User.countDocuments({ role: 'donor' }),

    User.countDocuments({ role: 'receiver' }),

    Donation.countDocuments(),

    Donation.countDocuments({
      status: /^Completed$/i,
    }),

    DonationRequest.countDocuments({
      status: /^Pending$/i,
    }),

    Donation.countDocuments({
      status: /^Expired$/i,
    }),

    Donation.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('title city status quantity unit createdAt'),

    DonationRequest.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('donation', 'title unit')
      .select('requestedQuantity status createdAt donation'),

    ContactMessage.countDocuments({
      status: /^New$/i,
    }),

    ContactMessage.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name email subject message status createdAt'),
  ]);

  const recentActivity = [
    ...recentDonations.map((d) => ({
      id: d._id,
      kind: 'Donation',
      summary: `${d.title} (${d.quantity} ${d.unit}) in ${d.city}`,
      status: d.status,
      createdAt: d.createdAt,
    })),

    ...recentRequests.map((r) => ({
      id: r._id,
      kind: 'Request',
      summary: `${r.requestedQuantity} ${
        r.donation?.unit || 'items'
      } for ${r.donation?.title || 'Listing'}`,
      status: r.status,
      createdAt: r.createdAt,
    })),
  ]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    )
    .slice(0, 8);

  res.json(
    new ApiResponse(
      200,
      {
        stats: {
          totalUsers,
          totalDonors,
          totalReceivers,
          totalDonations,
          completedDonations,
          pendingRequests,
          expiredDonations,
          newContactMessages: contactMessages,
        },
        recentDonations,
        recentRequests,
        recentContacts,
        recentActivity,
      },
      'Admin dashboard retrieved successfully'
    )
  );
});

export const listUsers = asyncHandler(async (req, res) => {
  const role = sanitizeString(req.query.role, 20).toLowerCase();
  const search = sanitizeString(req.query.search, 100);

  const query = {};

  if (role && role !== 'all') {
    query.role = role;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');

    query.$or = [
      { name: regex },
      { email: regex },
      { organizationName: regex },
      { city: regex },
    ];
  }

  const users = await User.find(query).sort({
    createdAt: -1,
  });

  res.json(
    new ApiResponse(
      200,
      users,
      'Users retrieved successfully'
    )
  );
});

export const blockUser = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) {
    throw new ApiError(
      400,
      'You cannot block your own administrator account'
    );
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    {
      isBlocked: true,
      refreshTokenHash: null,
    },
    { new: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  res.json(
    new ApiResponse(
      200,
      user,
      'User blocked and active sessions revoked'
    )
  );
});

export const unblockUser = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { isBlocked: false },
    { new: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  res.json(
    new ApiResponse(
      200,
      user,
      'User unblocked successfully'
    )
  );
});

export const listDonations = asyncHandler(async (_req, res) => {
  const donations = await Donation.find()
    .populate('donor', 'name organizationName city')
    .sort({ createdAt: -1 });

  res.json(
    new ApiResponse(
      200,
      donations,
      'Donations retrieved successfully'
    )
  );
});

export const listRequests = asyncHandler(async (_req, res) => {
  const requests = await DonationRequest.find()
    .populate('donation', 'title status unit')
    .populate('receiver', 'name organizationName city')
    .sort({ createdAt: -1 });

  res.json(
    new ApiResponse(
      200,
      requests,
      'Requests retrieved successfully'
    )
  );
});

export const getAnalytics = asyncHandler(async (_req, res) => {
  const [byCategory, byCity, byStatus] = await Promise.all([
    Donation.aggregate([
      {
        $group: {
          _id: {
            $ifNull: ['$category', 'Uncategorized'],
          },
          value: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          name: '$_id',
          value: 1,
        },
      },
      { $sort: { value: -1 } },
    ]),

    Donation.aggregate([
      {
        $group: {
          _id: {
            $ifNull: ['$city', 'Unknown'],
          },
          value: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          name: '$_id',
          value: 1,
        },
      },
      { $sort: { value: -1 } },
    ]),

    Donation.aggregate([
      {
        $group: {
          _id: {
            $toLower: {
              $ifNull: ['$status', 'unknown'],
            },
          },
          value: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          name: '$_id',
          value: 1,
        },
      },
      { $sort: { value: -1 } },
    ]),
  ]);

  res.json(
    new ApiResponse(
      200,
      {
        byCategory,
        byCity,
        byStatus,
      },
      'Analytics retrieved successfully'
    )
  );
});
