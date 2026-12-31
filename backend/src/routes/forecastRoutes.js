import { Router } from 'express';
import {
  addForecast,
  editForecast,
  getForecasts,
  getReadingsHistory,
  removeForecast,
} from '../controllers/forecastController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Saved forecasts CRUD (user-isolated)
router.get('/forecasts', authenticate, getForecasts);
router.post('/forecasts', authenticate, addForecast);
router.put('/forecasts/:id', authenticate, editForecast);
router.delete('/forecasts/:id', authenticate, removeForecast);

// Historical readings & multi-station comparison
router.get('/readings/history', authenticate, getReadingsHistory);

export default router;
