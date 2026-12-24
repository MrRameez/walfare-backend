import { Router } from 'express';
import * as donor from '../controllers/donor.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateCreateDonation, validateUpdateDonation } from '../validators/donation.validator.js';
import { validateObjectIdParam } from '../validators/request.validator.js';

const router = Router();
router.use(authenticate, authorize('donor', 'admin'));
router.get('/dashboard', donor.getDashboard);
router.get('/donations', donor.listMyDonations);
router.post('/donations', validateCreateDonation, donor.createDonation);
router.put('/donations/:id', validateObjectIdParam('id'), validateUpdateDonation, donor.updateDonation);
router.delete('/donations/:id', validateObjectIdParam('id'), donor.deleteDonation);
export default router;
