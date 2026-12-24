import { ApiError } from '../utils/ApiError.js';
import { isValidEmail, sanitizeString } from '../utils/sanitize.js';

export function validateRegister(req, _res, next) {
  const name = sanitizeString(req.body?.name, 120);
  const email = sanitizeString(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const phone = sanitizeString(req.body?.phone, 40);
  const role = sanitizeString(req.body?.role, 20).toLowerCase();
  const address = sanitizeString(req.body?.address, 240);
  const city = sanitizeString(req.body?.city, 80);

  const errors = [];
  if (!name) errors.push('Full name is required');
  if (!isValidEmail(email)) errors.push('Valid email address is required');
  if (password.length < 8) errors.push('Password must be at least 8 characters');
  if (!phone) errors.push('Phone number is required');
  if (role !== 'donor' && role !== 'receiver') {
    errors.push('Role must be either donor or receiver');
  }
  if (!address) errors.push('Street address is required');
  if (!city) errors.push('City is required');

  if (errors.length) {
    return next(new ApiError(400, errors[0], errors));
  }
  req.validatedBody = {
    name,
    email,
    password,
    phone,
    role,
    organizationName: sanitizeString(req.body?.organizationName, 160),
    accountType: sanitizeString(req.body?.accountType, 80),
    address,
    city,
  };
  next();
}

export function validateLogin(req, _res, next) {
  const email = sanitizeString(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!isValidEmail(email) || !password) {
    return next(new ApiError(400, 'Valid email and password are required'));
  }
  req.validatedBody = { email, password };
  next();
}

export function validatePasswordChange(req, _res, next) {
  const currentPassword =
    typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!currentPassword || newPassword.length < 8) {
    return next(new ApiError(400, 'Current password and new password (min 8 characters) are required'));
  }
  req.validatedBody = { currentPassword, newPassword };
  next();
}

export function validateResetPassword(req, _res, next) {
  const token = sanitizeString(req.body?.token, 128);
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!token || newPassword.length < 8) {
    return next(new ApiError(400, 'Valid reset token and new password (min 8 characters) are required'));
  }
  req.validatedBody = { token, newPassword };
  next();
}
