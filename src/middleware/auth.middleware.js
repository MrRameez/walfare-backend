
import { User } from '../models/User.js';
import { verifyAccessToken } from '../services/token.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required. Please sign in.');
  }

  const token = header.slice(7).trim();

  if (!token) {
    throw new ApiError(401, 'Access token is missing');
  }

  let decoded;

  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, 'Access token expired or invalid');
  }

  if (!decoded?.sub) {
    throw new ApiError(401, 'Invalid access token');
  }

  const user = await User.findById(decoded.sub);

  if (!user) {
    throw new ApiError(401, 'Account not found');
  }

  if (user.isBlocked) {
    throw new ApiError(
      403,
      'Your account has been suspended by an administrator'
    );
  }

  req.user = user;

  next();
});

