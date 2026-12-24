import { Router } from 'express';
import * as admin from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateObjectIdParam } from '../validators/request.validator.js';

const router = Router();
router.use(authenticate, authorize('admin'));
router.get('/dashboard', admin.getDashboard);
router.get('/users', admin.listUsers);
router.put('/users/:id/block', validateObjectIdParam('id'), admin.blockUser);
router.put('/users/:id/unblock', validateObjectIdParam('id'), admin.unblockUser);
router.get('/donations', admin.listDonations);
router.get('/requests', admin.listRequests);
router.get('/analytics', admin.getAnalytics);
export default router;
