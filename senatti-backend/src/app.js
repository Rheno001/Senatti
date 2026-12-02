import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import healthRouter from './routes/health.routes.js';
import waitlistRouter from './routes/waitlist.routes.js';
import adminWaitlistRouter from './routes/adminWaitlist.routes.js';
import adminAuthRouter from './routes/adminAuth.routes.js';
import errorHandler from './middleware/errorHandler.js';
import notFoundHandler from './middleware/notFoundHandler.js';

const app = express();

// Trust Render / reverse proxy for secure cookies and client IP rate limiting
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration allowing both customer frontend and admin dashboard origins
const allowedOrigins = [env.FRONTEND_URL, env.ADMIN_URL]
  .flatMap((value) => (typeof value === 'string' ? value.split(',') : []))
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api/v1/health', healthRouter);
app.use('/api/v1/waitlist', waitlistRouter);
app.use('/api/v1/admin/auth', adminAuthRouter);
app.use('/api/v1/admin/waitlist', adminWaitlistRouter);

// 404 Handler for unmatched routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

export default app;
