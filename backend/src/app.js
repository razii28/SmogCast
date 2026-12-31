import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { getFirebaseStatus } from './config/firebase.js';
import authRoutes from './routes/authRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import forecastRoutes from './routes/forecastRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (req, res) => {
    res.json({
      success: true,
      service: 'SmogCast API',
      status: 'operational',
      message: 'Backend API is running. Open the frontend at http://localhost:5173',
      health: '/api/health',
      database: getFirebaseStatus(),
    });
  });

  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      service: 'SmogCast API',
      status: 'operational',
      timestamp: new Date().toISOString(),
      database: getFirebaseStatus(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', dashboardRoutes);
  app.use('/api', locationRoutes);
  app.use('/api', alertRoutes);
  app.use('/api', forecastRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
