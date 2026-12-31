import { Router } from 'express';
import { dashboard, publicOverview } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/public/overview', publicOverview);
router.get('/dashboard', authenticate, dashboard);

export default router;
