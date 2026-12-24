import { Router } from 'express';
import * as donation from '../controllers/donation.controller.js';
import { validateObjectIdParam } from '../validators/request.validator.js';

const router = Router();
router.get('/', donation.listDonations);
router.get('/:id', validateObjectIdParam('id'), donation.getDonationById);
export default router;
