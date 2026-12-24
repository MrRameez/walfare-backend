
import { ApiError } from '../utils/ApiError.js';
import { sanitizeString } from '../utils/sanitize.js';

export function validateAiChat(req, _res, next) {
  const message = sanitizeString(req.body?.message, 1000);

  if (!message) {
    return next(
      new ApiError(400, 'Please provide a message for the assistant')
    );
  }

  const rawHistory = Array.isArray(req.body?.history)
    ? req.body.history
    : [];

  const history = rawHistory
    .filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string'
    )
    .slice(-8)
    .map((item) => ({
      role: item.role,
      content: sanitizeString(item.content, 600),
    }));

  req.validatedBody = { message, history };

  next();
}

export function validateAiRecommendation(req, _res, next) {
  const body = req.body || {};

  const minQuantity =
    body.minQuantity !== undefined &&
    body.minQuantity !== null &&
    body.minQuantity !== ''
      ? Number(body.minQuantity)
      : undefined;

  if (
    minQuantity !== undefined &&
    (!Number.isFinite(minQuantity) || minQuantity < 1)
  ) {
    return next(
      new ApiError(400, 'Minimum quantity must be a valid positive number')
    );
  }

  const hasLatitude =
    body.latitude !== undefined &&
    body.latitude !== null &&
    body.latitude !== '';

  const hasLongitude =
    body.longitude !== undefined &&
    body.longitude !== null &&
    body.longitude !== '';

  if (hasLatitude !== hasLongitude) {
    return next(
      new ApiError(400, 'Both latitude and longitude are required together')
    );
  }

  let latitude = null;
  let longitude = null;

  if (hasLatitude && hasLongitude) {
    latitude = Number(body.latitude);
    longitude = Number(body.longitude);

    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      return next(new ApiError(400, 'Invalid latitude'));
    }

    if (
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      return next(new ApiError(400, 'Invalid longitude'));
    }
  }

  const urgency = sanitizeString(body.urgency, 20) || 'any';

  const allowedUrgencies = ['any', 'high', 'moderate', 'low'];

  if (!allowedUrgencies.includes(urgency.toLowerCase())) {
    return next(new ApiError(400, 'Invalid urgency value'));
  }

  req.validatedBody = {
    city: sanitizeString(body.city, 80) || undefined,
    category: sanitizeString(body.category, 60) || undefined,
    minQuantity,
    dietaryPreference:
      sanitizeString(body.dietaryPreference, 60) || undefined,
    urgency: urgency.toLowerCase(),
    notes: sanitizeString(body.notes, 300) || undefined,
    latitude,
    longitude,
  };

  next();
}
