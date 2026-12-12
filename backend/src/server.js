import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import morgan from 'morgan';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { assertStartupEnv, getClientOrigins } from './config/env.js';
import { connectDB } from './config/db.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { csrfProtection } from './middleware/csrf.js';
import { uploadDir } from './middleware/upload.js';
import { setupSocketHandlers } from './sockets/socketHandler.js';

// Route imports
import authRoutes from './routes/authRoutes.js';
import educationRoutes from './routes/educationRoutes.js';
import pricingRoutes from './routes/pricingRoutes.js';
import teacherRoutes from './routes/teacherRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import liveSessionRoutes from './routes/liveSessionRoutes.js';
import financialRoutes from './routes/financialRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import chatRoutes from './routes/chatRoutes.js';

dotenv.config();

// Fail fast on missing security-critical configuration (JWT secret, database URI).
assertStartupEnv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const allowedOrigins = getClientOrigins();

// Behind a reverse proxy the real client IP only arrives via X-Forwarded-For,
// and only when the proxy is trusted. Opt in explicitly with TRUST_PROXY.
if (process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1') {
  app.set('trust proxy', 1);
}

// Setup Socket.IO with an explicit origin allowlist (same as the HTTP API)
const io = new Server(server, {
  cors: {
    origin: allowedOrigins.length > 0 ? allowedOrigins : false,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    // The socket handshake authenticates with the httpOnly session cookie.
    credentials: true,
  },
});

// Attach Socket.IO to requests
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Security headers
app.use(
  helmet({
    contentSecurityPolicy: false, // JSON API only; the SPA is served separately
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Middleware
app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : false,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// Cookie-authenticated state changes must echo the CSRF cookie (double submit).
app.use(csrfProtection);
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Static folder for file uploads (same directory the upload middleware writes to)
app.use('/uploads', express.static(uploadDir));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/education', educationRoutes);
app.use('/api/pricing', pricingRoutes);
app.use('/api/teachers', teacherRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/live', liveSessionRoutes);
app.use('/api/financial', financialRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/chat', chatRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date(),
    service: 'Alm Tutoring Platform API',
  });
});

// Optional: serve the built single-page app from this same server, so the app,
// its API, uploads and the socket share one origin. A service worker and an
// installable manifest both need a real https origin, and same-origin also keeps
// the session cookie and CSRF header working without any cross-site setup.
// Enable with SERVE_CLIENT=true (the build must exist at frontend/dist).
const CLIENT_DIST = path.resolve(__dirname, '../../frontend/dist');
if (process.env.SERVE_CLIENT === 'true' && fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
  app.use(
    express.static(CLIENT_DIST, {
      index: false,
      setHeaders: (res, filePath) => {
        // The service worker must never be cached, or a new build cannot take over.
        if (filePath.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache');
      },
    })
  );
  // Any non-API GET falls back to index.html so client-side routes deep-link.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

app.use(notFound);

// Setup WebRTC and Notification Socket Listeners
setupSocketHandlers(io);

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  server.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
};

startServer();

export { app, server, io };
