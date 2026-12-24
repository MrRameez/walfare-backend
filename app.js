import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import cloudinary, { isCloudinaryConfigured } from './src/config/cloudinary.js';
import { env } from './src/config/env.js';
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

app.set('trust proxy', 1);
app.use(helmet());

const allowedOrigins = env.CLIENT_URL.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('CORS origin not permitted'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests. Please try again later.' },
  })
);

app.get('/api/health', (_req, res) => {
  res.json(new ApiResponse(200, { status: 'ok', service: 'FoodBridge AI API' }, 'Healthy'));
});

app.use('/api', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/donor', donorRoutes);
app.use('/api/receiver', receiverRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ai', aiRoutes);

app.post(
  '/api/upload/image',
  authenticate,
  uploadImage.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ApiError(400, 'Please attach a JPEG, PNG, or WebP image file');
    }
    if (!isCloudinaryConfigured) {
      throw new ApiError(
        503,
        'Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to backend/.env'
      );
    }
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'foodbridge-ai', resource_type: 'image' },
        (error, output) => {
          if (error) reject(error);
          else resolve(output);
        }
      );
      stream.end(req.file.buffer);
    });
    res.status(201).json(
      new ApiResponse(201, { url: result.secure_url, publicId: result.public_id }, 'Image uploaded')
    );
  })
);

app.all('/api/*', (_req, _res, next) => next(new ApiError(404, 'API endpoint not found')));
app.use(errorHandler);

export default app;
