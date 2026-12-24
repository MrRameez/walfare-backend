
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function verifyCookieOrigin(req, _res, next) {
  const origin = req.headers.origin;

  const allowed = env.CLIENT_URL.split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  // Requests without Origin are allowed for Postman
  // and server-to-server clients.
  if (!origin) {
    return next();
  }

  if (!allowed.includes(origin)) {
    return next(
      new ApiError(403, 'Cross-origin cookie request blocked')
    );
  }

  next();
}

