import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth.routes';
import calendarsRoutes from './routes/calendars.routes';
import clientsRoutes from './routes/clients.routes';
import feedPlansRoutes from './routes/feedPlans.routes';
import filesRoutes from './routes/files.routes';
import growthRecordsRoutes from './routes/growthRecords.routes';
import invoicesRoutes from './routes/invoices.routes';
import notificationsRoutes from './routes/notifications.routes';
import reportsRoutes from './routes/reports.routes';
import sharingRoutes from './routes/sharing.routes';
import ticketsRoutes from './routes/tickets.routes';
import usersRoutes from './routes/users.routes';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          origin === env.frontendUrl ||
          origin.endsWith('.vercel.app') ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:')
        ) {
          return callback(null, true);
        }
        if (!env.isProd) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.nodeEnv !== 'test') {
    app.use(
      '/api/auth/login',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 50,
        message: { message: 'Too many login attempts, please try again later.' },
      })
    );
  }

  app.get('/', (_req, res) => {
    res.json({
      product: 'Userox flow API',
      company: 'Userox Innovations',
      status: 'running',
      health: '/api/health',
      frontendUrl: env.frontendUrl,
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      product: 'Userox flow',
      company: 'Userox Innovations',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/clients', clientsRoutes);
  app.use('/api/calendars', calendarsRoutes);
  app.use('/api/feed-plans', feedPlansRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/sharing', sharingRoutes);
  app.use('/api/tickets', ticketsRoutes);
  app.use('/api/invoices', invoicesRoutes);
  app.use('/api/growth-records', growthRecordsRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/files', filesRoutes);

  app.use(errorHandler);
  return app;
}
