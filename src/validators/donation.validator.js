
import { ApiError } from '../utils/ApiError.js';
import { isSafeImageUrl, sanitizeString } from '../utils/sanitize.js';

const ALLOWED_CATEGORIES = [
  'Fresh Produce',
  'Bakery',
  'Prepared Meals',
  'Dry Goods',
  'Dairy',
  'Beverages',
];


function isValidQuantity(value, min = 1) {
  const quantity = Number(value);

  return (
    Number.isFinite(quantity) &&
    Number.isInteger(quantity) &&
    quantity >= min &&
    quantity <= 10000
  );
}

function isFutureDate(value) {
  const date = new Date(value);

  return (
    !Number.isNaN(date.getTime()) &&
    date.getTime() > Date.now()
  );
}

export function validateCreateDonation(req, _res, next) {
  const body = req.body || {};

  const title = sanitizeString(body.title, 140);
  const category = sanitizeString(body.category, 60);
  const description = sanitizeString(body.description, 1500);
  const quantity = Number(body.quantity);
  const unit = sanitizeString(body.unit, 40) || 'meals';
  const foodType = sanitizeString(body.foodType, 60) || 'Mixed';
  const image = sanitizeString(body.image, 500);
  const pickupAddress = sanitizeString(body.pickupAddress, 240);
  const city = sanitizeString(body.city, 80);
  const pickupDeadline = new Date(body.pickupDeadline);

  const errors = [];

  if (!title) errors.push('Food title is required');

  if (!ALLOWED_CATEGORIES.includes(category)) {
    errors.push(`Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`);
  }

  if (!description) errors.push('Description is required');

  if (!isValidQuantity(body.quantity)) {
    errors.push('Quantity must be a whole number between 1 and 10,000');
  }

  if (!pickupAddress) errors.push('Pickup address is required');

  if (!city) errors.push('City is required');

  if (!isFutureDate(body.pickupDeadline)) {
    errors.push('Pickup deadline must be a future date and time');
  }

  if (image && !isSafeImageUrl(image)) {
    errors.push('Image URL must use http or https');
  }

  if (errors.length) {
    return next(new ApiError(400, errors[0], errors));
  }

  req.validatedBody = {
    title,
    category,
    description,
    quantity,
    unit,
    foodType,
    image,
    pickupAddress,
    city,
    pickupDeadline,
  };

  next();
}

export function validateUpdateDonation(req, _res, next) {
  const body = req.body || {};
  const updates = {};

  if (body.title !== undefined) {
    const title = sanitizeString(body.title, 140);

    if (!title) {
      return next(new ApiError(400, 'Food title cannot be empty'));
    }

    updates.title = title;
  }

  if (body.category !== undefined) {
    const category = sanitizeString(body.category, 60);

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return next(new ApiError(400, 'Invalid food category'));
    }

    updates.category = category;
  }

  if (body.description !== undefined) {
    const description = sanitizeString(body.description, 1500);

    if (!description) {
      return next(new ApiError(400, 'Description cannot be empty'));
    }

    updates.description = description;
  }

  if (body.quantity !== undefined) {
    if (!isValidQuantity(body.quantity, 0)) {
      return next(
        new ApiError(400, 'Quantity must be a whole number between 0 and 10,000')
      );
    }

    updates.quantity = Number(body.quantity);
  }

  if (body.unit !== undefined) {
    const unit = sanitizeString(body.unit, 40);

    if (!unit) {
      return next(new ApiError(400, 'Unit cannot be empty'));
    }

    updates.unit = unit;
  }

  if (body.foodType !== undefined) {
    const foodType = sanitizeString(body.foodType, 60);

    if (!foodType) {
      return next(new ApiError(400, 'Food type cannot be empty'));
    }

    updates.foodType = foodType;
  }

  if (body.image !== undefined) {
    const image = sanitizeString(body.image, 500);

    if (!isSafeImageUrl(image)) {
      return next(new ApiError(400, 'Invalid image URL'));
    }

    updates.image = image;
  }

  if (body.pickupAddress !== undefined) {
    const pickupAddress = sanitizeString(body.pickupAddress, 240);

    if (!pickupAddress) {
      return next(new ApiError(400, 'Pickup address cannot be empty'));
    }

    updates.pickupAddress = pickupAddress;
  }

  if (body.city !== undefined) {
    const city = sanitizeString(body.city, 80);

    if (!city) {
      return next(new ApiError(400, 'City cannot be empty'));
    }

    updates.city = city;
  }

  if (body.pickupDeadline !== undefined) {
    if (!isFutureDate(body.pickupDeadline)) {
      return next(
        new ApiError(400, 'Pickup deadline must be a future date and time')
      );
    }

    updates.pickupDeadline = new Date(body.pickupDeadline);
  }

  if (body.status !== undefined) {
    return next(
      new ApiError(400, 'Donation status is managed by the request and pickup workflow')
    );
  }

  if (Object.keys(updates).length === 0) {
    return next(new ApiError(400, 'Please provide valid fields to update'));
  }

  req.validatedBody = updates;

  next();
}
