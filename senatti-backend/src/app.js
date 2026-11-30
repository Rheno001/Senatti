import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import healthRouter from './routes/health.routes.js';
import waitlistRouter from './routes/waitlist.routes.js';
import adminWaitlistRouter from './routes/adminWaitlist.routes.js';
import errorHandler from './middleware/errorHandler.js';
import notFoundHandler from './middleware/notFoundHandler.js';

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration using frontend URL from env
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api/v1/health', healthRouter);
app.use('/api/v1/waitlist', waitlistRouter);
app.use('/api/v1/admin/waitlist', adminWaitlistRouter);

// 404 Handler for unmatched routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

export default app;
