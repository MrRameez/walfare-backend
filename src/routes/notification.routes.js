import { Router } from 'express';
import { listMyNotifications, markAsRead } from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateObjectIdParam } from '../validators/request.validator.js';

const router = Router();
router.use(authenticate);
router.get('/', listMyNotifications);
router.put('/:id/read', validateObjectIdParam('id'), markAsRead);
export default router;
