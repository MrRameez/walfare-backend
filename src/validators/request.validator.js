
import { ApiError } from '../utils/ApiError.js';
import { isValidObjectId, sanitizeString } from '../utils/sanitize.js';

export function validateCreateRequest(req, _res, next) {
  const donationId = sanitizeString(req.body?.donationId, 64);
  const requestedQuantity = Number(req.body?.requestedQuantity);
  const message = sanitizeString(req.body?.message, 600);

  if (!isValidObjectId(donationId)) {
    return next(new ApiError(400, 'Valid donationId is required'));
  }

  if (
    !Number.isInteger(requestedQuantity) ||
    requestedQuantity < 1 ||
    requestedQuantity > 10000
  ) {
    return next(
      new ApiError(400, 'Requested quantity must be an integer between 1 and 10000')
    );
  }

  req.validatedBody = { donationId, requestedQuantity, message };
  next();
}

export function validateCreateReview(req, _res, next) {
  const donationId = sanitizeString(req.body?.donationId, 64);
  const rating = Number(req.body?.rating);
  const comment = sanitizeString(req.body?.comment, 800);

  if (!isValidObjectId(donationId)) {
    return next(new ApiError(400, 'Valid donationId is required'));
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return next(new ApiError(400, 'Rating must be an integer between 1 and 5'));
  }

  if (!comment) {
    return next(new ApiError(400, 'Review comment is required'));
  }

  req.validatedBody = { donationId, rating, comment };
  next();
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, _res, next) => {
    if (!isValidObjectId(req.params[paramName])) {
      return next(new ApiError(400, `Invalid ${paramName} parameter`));
    }

    next();
  };
}
