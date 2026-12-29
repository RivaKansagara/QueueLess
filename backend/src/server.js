import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import { initSocketServer } from './config/socket.js';
import { ensureBusinessesSeeded } from './seed/seedBusinesses.js';
import authRoutes from './routes/authRoutes.js';
import businessRoutes from './routes/businessRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import queueRoutes from './routes/queueRoutes.js';
import qrRoutes from './routes/qrRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import adminStaffRoutes from './routes/adminStaffRoutes.js';
import adminServiceRoutes from './routes/adminServiceRoutes.js';
import staffQueueRoutes from './routes/staffQueueRoutes.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

const normalizeOrigin = (origin) => String(origin || '').trim().replace(/\/+$/, '');

export const getAllowedOrigins = () => {
  const configured = process.env.CLIENT_ORIGIN
    ? process.env.CLIENT_ORIGIN.split(',').map(normalizeOrigin).filter(Boolean)
    : [];

  return [...new Set(configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS)];
};

export const createApp = () => {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  const corsOptions = {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'queueless-customer-backend',
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      phase: 2,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/businesses', businessRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/queue', queueRoutes);
  app.use('/api/qr', qrRoutes);
  app.use('/api/customer', customerRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/admin/staff', adminStaffRoutes);
  app.use('/api/admin/services', adminServiceRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/staff', staffQueueRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

export const createHttpServerWithSocket = () => {
  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer, getAllowedOrigins());
  return { app, httpServer, io };
};

const startServer = async () => {
  try {
    await connectDB();
    await ensureBusinessesSeeded();
    const { httpServer } = createHttpServerWithSocket();
    const port = Number(process.env.PORT || 5000);
    httpServer.listen(port, () => {
      console.log(`QueueLess Customer Backend + Socket.IO running on http://localhost:${port}`);
    });
  } catch (err) {
    console.error('Failed to start backend server:', err.message);
    process.exit(1);
  }
};

// Only auto-start HTTP listener when executed directly (allows importing createApp/createHttpServerWithSocket in tests)
const isDirectExecution =
  process.argv[1] && process.argv[1].toLowerCase().endsWith('server.js');
if (isDirectExecution) {
  startServer();
}
