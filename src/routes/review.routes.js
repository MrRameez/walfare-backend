import { Router } from 'express';
import { createReview } from '../controllers/review.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateCreateReview } from '../validators/request.validator.js';

const router = Router();
router.post('/', authenticate, authorize('receiver'), validateCreateReview, createReview);
export default router;
