import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const REFRESH_COOKIE_NAME = 'fb_refresh_token';

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function signAccessToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role, email: user.email }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export function signRefreshToken(user) {
  return jwt.sign({ sub: String(user._id), type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
  if (!decoded || decoded.type !== 'refresh' || !decoded.sub) {
    throw new Error('Invalid refresh token');
  }
  return decoded;
}

export function buildRefreshCookieOptions(req) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || env.isProduction;
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    ...(isHttps ? { partitioned: true } : {}),
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function setRefreshCookie(req, res, refreshToken) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, buildRefreshCookieOptions(req));
}

export function clearRefreshCookie(req, res) {
  const { maxAge: _maxAge, ...options } = buildRefreshCookieOptions(req);
  res.clearCookie(REFRESH_COOKIE_NAME, options);
}
