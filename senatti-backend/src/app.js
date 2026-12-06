import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import healthRouter from './routes/health.routes.js';
import waitlistRouter from './routes/waitlist.routes.js';
import adminWaitlistRouter from './routes/adminWaitlist.routes.js';
import adminAuthRouter from './routes/adminAuth.routes.js';
import adminCampaignsRouter from './routes/adminCampaigns.routes.js';
import webhooksRouter from './routes/webhooks.routes.js';
import errorHandler from './middleware/errorHandler.js';
import notFoundHandler from './middleware/notFoundHandler.js';

const app = express();

// Trust Render / reverse proxy for secure cookies and client IP rate limiting
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration allowing only the configured customer/admin origins
const allowedOrigins = [
  'https://admin.senatti.co',
  'https://admin-senatti.netlify.app',
  'https://senatti.co',
  'https://www.senatti.co',
  'http://localhost:5173',
  'http://localhost:5174',
  env.FRONTEND_URL,
  env.ADMIN_URL,
]
  .flatMap((value) => (typeof value === 'string' ? value.split(',') : []))
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOriginSet = new Set(allowedOrigins);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOriginSet.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsing middleware (preserve rawBody for Resend webhook signature verification)
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api/v1/health', healthRouter);
app.use('/api/v1/waitlist', waitlistRouter);
app.use('/api/v1/admin/auth', adminAuthRouter);
app.use('/api/v1/admin/waitlist', adminWaitlistRouter);
app.use('/api/v1/admin/campaigns', adminCampaignsRouter);
app.use('/api/v1/webhooks', webhooksRouter);

// 404 Handler for unmatched routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

export default app;
