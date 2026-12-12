import express from 'express';
import {
  getPricingRules,
  createPricingRule,
  updatePricingRule,
  deletePricingRule,
  quotePrice,
} from '../controllers/pricingController.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

router.route('/')
  .get(getPricingRules)
  .post(protect, authorize('admin'), createPricingRule);

router.route('/:id')
  .put(protect, authorize('admin'), updatePricingRule)
  .delete(protect, authorize('admin'), deletePricingRule);

router.post('/quote', quotePrice);

export default router;
