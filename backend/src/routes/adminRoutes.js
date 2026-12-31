import { Router } from 'express';
import {
  cacheWriteSimulation,
  concurrencyDemo,
  pipelineOverview,
  retrainModel,
} from '../controllers/adminController.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

// Strictly protected: valid JWT + admin role required (403 Forbidden otherwise)
router.use(authenticate, requireRole('admin'));

router.get('/pipeline', pipelineOverview);
router.post('/simulate-write', cacheWriteSimulation);
router.post('/retrain', retrainModel);
router.post('/demo-concurrency', concurrencyDemo);

export default router;
