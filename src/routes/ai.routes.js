import { Router } from 'express';
import * as ai from '../controllers/ai.controller.js';
import { validateAiChat, validateAiRecommendation } from '../validators/ai.validator.js';

const router = Router();
router.post('/recommendations', validateAiRecommendation, ai.getRecommendations);
router.post('/chat', validateAiChat, ai.postChat);
export default router;
