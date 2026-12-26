
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

import cloudinary, {
  isCloudinaryConfigured,
} from './src/config/cloudinary.js';

import {
  env,
  validateRequiredEnv,
} from './src/config/env.js';

import { connectDatabase } from './src/config/database.js';

import { authenticate } from './src/middleware/auth.middleware.js';
import { errorHandler } from './src/middleware/error.middleware.js';
import { uploadImage } from './src/middleware/upload.middleware.js';

import adminRoutes from './src/routes/admin.routes.js';
import aiRoutes from './src/routes/ai.routes.js';
import authRoutes from './src/routes/auth.routes.js';
import donationRoutes from './src/routes/donation.routes.js';
import donorRoutes from './src/routes/donor.routes.js';
import notificationRoutes from './src/routes/notification.routes.js';
import publicRoutes from './src/routes/public.routes.js';
import receiverRoutes from './src/routes/receiver.routes.js';
import requestRoutes from './src/routes/request.routes.js';
import reviewRoutes from './src/routes/review.routes.js';

import { ApiError } from './src/utils/ApiError.js';
import { ApiResponse } from './src/utils/ApiResponse.js';
import { asyncHandler } from './src/utils/asyncHandler.js';

const app = express();

// Trust Vercel proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration
const allowedOrigins = env.CLIENT_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new ApiError(403, 'CORS origin not permitted')
      );
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
    ],
  })
);

// Body and cookie parsing
app.use(cookieParser());

app.use(express.json({ limit: '1mb' }));

app.use(
  express.urlencoded({
    extended: true,
    limit: '1mb',
  })
);

// Rate limiting
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests. Please try again later.',
    },
  })
);

// Liveness check: confirms Express is running.
// This endpoint does not require MongoDB.
app.get('/api/health/live', (_req, res) => {
  res.json(
    new ApiResponse(
      200,
      {
        status: 'ok',
        service: 'FoodBridge AI API',
      },
      'Server is running'
    )
  );
});

// IMPORTANT:
// Validate required environment variables and establish
// MongoDB connection before processing API requests.
const ensureDatabaseConnection = asyncHandler(
  async (_req, _res, next) => {
    validateRequiredEnv();

    await connectDatabase();

    next();
  }
);

app.use('/api', ensureDatabaseConnection);

// Readiness check: confirms database connectivity too.
app.get('/api/health', (_req, res) => {
  res.json(
    new ApiResponse(
      200,
      {
        status: 'ok',
        service: 'FoodBridge AI API',
        database: 'connected',
      },
      'Healthy'
    )
  );
});

// Public routes
app.use('/api', publicRoutes);

// Authentication routes
app.use('/api/auth', authRoutes);

// Donor routes
app.use('/api/donor', donorRoutes);

// Receiver routes
app.use('/api/receiver', receiverRoutes);

// Admin routes
app.use('/api/admin', adminRoutes);

// Donation routes
app.use('/api/donations', donationRoutes);

// Request routes
app.use('/api/requests', requestRoutes);

// Review routes
app.use('/api/reviews', reviewRoutes);

// Notification routes
app.use('/api/notifications', notificationRoutes);

// AI routes
app.use('/api/ai', aiRoutes);

// Image upload
app.post(
  '/api/upload/image',
  authenticate,
  uploadImage.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ApiError(
        400,
        'Please attach a JPEG, PNG, or WebP image file'
      );
    }

    if (!isCloudinaryConfigured) {
      throw new ApiError(
        503,
        'Cloudinary is not configured. Please check backend environment variables.'
      );
    }

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'foodbridge-ai',
          resource_type: 'image',
        },
        (error, output) => {
          if (error) {
            reject(error);
          } else {
            resolve(output);
          }
        }
      );

      stream.end(req.file.buffer);
    });

    res.status(201).json(
      new ApiResponse(
        201,
        {
          url: result.secure_url,
          publicId: result.public_id,
        },
        'Image uploaded'
      )
    );
  })
);

// Handle unknown API endpoints
app.all('/api/*', (_req, _res, next) => {
  next(new ApiError(404, 'API endpoint not found'));
});

// Global error handler (must remain last)
app.use(errorHandler);

export default app;
