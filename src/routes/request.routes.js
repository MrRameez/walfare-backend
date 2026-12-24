import { Router } from 'express';
import * as request from '../controllers/request.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateObjectIdParam } from '../validators/request.validator.js';

const router = Router();
router.use(authenticate);
router.get('/', request.listRequests);
router.put('/:id/accept', authorize('donor', 'admin'), validateObjectIdParam('id'), request.acceptRequest);
router.put('/:id/reject', authorize('donor', 'admin'), validateObjectIdParam('id'), request.rejectRequest);
router.put('/:id/complete', authorize('donor', 'admin'), validateObjectIdParam('id'), request.completeRequest);
export default router;
