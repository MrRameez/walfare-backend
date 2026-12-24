import { Router } from 'express';
import * as receiver from '../controllers/receiver.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateCreateRequest, validateObjectIdParam } from '../validators/request.validator.js';

const router = Router();
router.use(authenticate, authorize('receiver', 'admin'));
router.get('/dashboard', receiver.getDashboard);
router.get('/donations', receiver.getAvailableDonations);
router.post('/requests', validateCreateRequest, receiver.createRequest);
router.get('/requests', receiver.listMyRequests);
router.put('/requests/:id/cancel', validateObjectIdParam('id'), receiver.cancelRequest);
export default router;
