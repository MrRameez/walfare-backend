import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { User } from '../models/User.js';
import { sendEmail } from '../services/email.service.js';
import {
  clearRefreshCookie,
  hashToken,
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../services/token.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getCoordsForCity } from '../utils/geo.js';
import { sanitizeString } from '../utils/sanitize.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role, organizationName, accountType, address, city } =
    req.validatedBody;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const coords = getCoordsForCity(city);
  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    phone,
    role,
    organizationName,
    accountType: accountType || (role === 'donor' ? 'Restaurant' : 'NGO / Charity'),
    address,
    city,
    latitude: coords?.lat ?? null,
    longitude: coords?.lng ?? null,
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();

  setRefreshCookie(req, res, refreshToken);

  res
    .status(201)
    .json(new ApiResponse(201, { user: user.toJSON(), accessToken }, 'Account created successfully'));
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validatedBody;

  const user = await User.findOne({ email }).select('+password +refreshTokenHash');
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (user.isBlocked) {
    throw new ApiError(403, 'Your account has been suspended. Please contact support.');
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();

  setRefreshCookie(req, res, refreshToken);

  res.json(new ApiResponse(200, { user: user.toJSON(), accessToken }, 'Signed in successfully'));
});

export const logout = asyncHandler(async (req, res) => {
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const bodyToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
  const token = cookieToken || bodyToken;

  if (token) {
    await User.updateOne(
      { refreshTokenHash: hashToken(token) },
      { $set: { refreshTokenHash: null } }
    );
  }
  clearRefreshCookie(req, res);
  res.json(new ApiResponse(200, null, 'Signed out successfully'));
});

export const refreshToken = asyncHandler(async (req, res) => {
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const bodyToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
  const token = cookieToken || bodyToken;

  if (!token) {
    throw new ApiError(401, 'Refresh token missing');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    clearRefreshCookie(req, res);
    throw new ApiError(401, 'Refresh token expired or invalid');
  }

  const user = await User.findById(decoded.sub).select('+refreshTokenHash');
  if (!user || user.refreshTokenHash !== hashToken(token) || user.isBlocked) {
    clearRefreshCookie(req, res);
    throw new ApiError(401, 'Refresh token has been revoked');
  }

  const nextAccessToken = signAccessToken(user);
  const nextRefreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashToken(nextRefreshToken);
  await user.save();

  setRefreshCookie(req, res, nextRefreshToken);

  res.json(
    new ApiResponse(200, { user: user.toJSON(), accessToken: nextAccessToken }, 'Token refreshed')
  );
});

export const getMe = asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, req.user.toJSON(), 'Current user fetched'));
});

export const updateProfile = asyncHandler(async (req, res) => {
  const updates = {};
  const name = sanitizeString(req.body?.name, 120);
  const phone = sanitizeString(req.body?.phone, 40);
  const organizationName = sanitizeString(req.body?.organizationName, 160);
  const accountType = sanitizeString(req.body?.accountType, 80);
  const address = sanitizeString(req.body?.address, 240);
  const city = sanitizeString(req.body?.city, 80);

  if (name) updates.name = name;
  if (phone) updates.phone = phone;
  if (req.body?.organizationName !== undefined) updates.organizationName = organizationName;
  if (accountType) updates.accountType = accountType;
  if (address) updates.address = address;
  if (city) {
    updates.city = city;
    const coords = getCoordsForCity(city);
    if (coords) {
      updates.latitude = coords.lat;
      updates.longitude = coords.lng;
    }
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });
  res.json(new ApiResponse(200, user.toJSON(), 'Profile updated successfully'));
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.validatedBody;
  const user = await User.findById(req.user._id).select('+password +refreshTokenHash');
  if (!(await bcrypt.compare(currentPassword, user.password))) {
    throw new ApiError(401, 'Current password is incorrect');
  }
  user.password = await bcrypt.hash(newPassword, 10);
  user.refreshTokenHash = null;
  await user.save();

  clearRefreshCookie(req, res);
  res.json(new ApiResponse(200, null, 'Password updated. Please sign in again.'));
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = sanitizeString(req.body?.email, 160).toLowerCase();
  const user = email ? await User.findOne({ email }).select('+resetTokenHash +resetTokenExpiresAt') : null;
  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    user.resetTokenHash = hashToken(rawToken);
    user.resetTokenExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    await sendEmail({
      to: user.email,
      subject: 'Reset your FoodBridge AI password',
      text: `Use this reset token within 30 minutes: ${rawToken}`,
    });
  }
  res.json(
    new ApiResponse(200, null, 'If an account matches that email, password reset instructions have been sent.')
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.validatedBody;
  const user = await User.findOne({
    resetTokenHash: hashToken(token),
    resetTokenExpiresAt: { $gt: new Date() },
  }).select('+password +resetTokenHash +resetTokenExpiresAt +refreshTokenHash');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or has expired');
  }

  user.password = await bcrypt.hash(newPassword, 10);
  user.resetTokenHash = null;
  user.resetTokenExpiresAt = null;
  user.refreshTokenHash = null;
  await user.save();

  res.json(new ApiResponse(200, null, 'Password reset successfully. Please sign in.'));
});
