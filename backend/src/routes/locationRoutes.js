import { Router } from 'express';
import {
  createSaved,
  editSaved,
  getAllStations,
  getSaved,
  removeSaved,
} from '../controllers/locationController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Public list of Lahore monitoring stations (for Signup dropdown & Landing strip)
router.get('/locations', getAllStations);

// Protected Saved Locations CRUD (user-isolated)
router.get('/saved-locations', authenticate, getSaved);
router.post('/saved-locations', authenticate, createSaved);
router.put('/saved-locations/:id', authenticate, editSaved);
router.delete('/saved-locations/:id', authenticate, removeSaved);

export default router;
