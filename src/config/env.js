
import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const port = Number(process.env.PORT || 5000);

export const env = {
  PORT: port,
  NODE_ENV: nodeEnv,
  isProduction: nodeEnv === 'production',

  MONGODB_URI: process.env.MONGODB_URI || '',

  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || '',

  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',

  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',

  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',

  ADMIN_NAME: process.env.ADMIN_NAME || 'FoodBridge Administrator',
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || '',
  ADMIN_PHONE: process.env.ADMIN_PHONE || '0000000000',
  ADMIN_ADDRESS: process.env.ADMIN_ADDRESS || 'FoodBridge HQ',
  ADMIN_CITY: process.env.ADMIN_CITY || 'Karachi',
};

export function validateRequiredEnv() {
  const missing = [];

  if (!env.MONGODB_URI) missing.push('MONGODB_URI');
  if (!env.JWT_SECRET) missing.push('JWT_SECRET');
  if (!env.JWT_REFRESH_SECRET) missing.push('JWT_REFRESH_SECRET');

  if (!Number.isInteger(env.PORT) || env.PORT < 1 || env.PORT > 65535) {
    throw new Error('PORT must be a valid number between 1 and 65535');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s) in backend/.env: ${missing.join(', ')}`
    );
  }
}
