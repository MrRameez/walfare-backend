import { Router } from 'express';
import { getPublicReviews, getPublicStats, submitContact } from '../controllers/public.controller.js';

const router = Router();
router.get('/public/stats', getPublicStats);
router.get('/public/reviews', getPublicReviews);
router.post('/contact', submitContact);
export default router;
