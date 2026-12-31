import { Router } from 'express';
import {
  addNotification,
  editNotification,
  getNotifications,
  getPreferences,
  readAll,
  removeNotification,
  savePreferences,
} from '../controllers/alertController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Alert preferences (user-isolated)
router.get('/alerts/preferences', authenticate, getPreferences);
router.put('/alerts/preferences', authenticate, savePreferences);

// Notifications CRUD (user-isolated)
router.get('/notifications', authenticate, getNotifications);
router.post('/notifications', authenticate, addNotification);
router.put('/notifications/read-all', authenticate, readAll);
router.put('/notifications/:id', authenticate, editNotification);
router.delete('/notifications/:id', authenticate, removeNotification);

export default router;
