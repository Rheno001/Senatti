import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import { isAllowedOrigin } from './config/origins.js';
import healthRouter from './routes/health.routes.js';
import waitlistRouter from './routes/waitlist.routes.js';
import adminWaitlistRouter from './routes/adminWaitlist.routes.js';
import adminAuthRouter from './routes/adminAuth.routes.js';
import adminCampaignsRouter from './routes/adminCampaigns.routes.js';
import adminVouchersRouter from './routes/adminVouchers.routes.js';
import adminManagementRouter from './routes/adminManagement.routes.js';
import webhooksRouter from './routes/webhooks.routes.js';
import customerAuthRouter from './routes/customerAuth.routes.js';
import customersRouter from './routes/customers.routes.js';
import productsRouter from './routes/products.routes.js';
import adminProductsRouter from './routes/adminProducts.routes.js';
import cartRouter from './routes/cart.routes.js';
import ordersRouter from './routes/orders.routes.js';
import adminOrdersRouter from './routes/adminOrders.routes.js';
import requireShopEnabled from './middleware/requireShopEnabled.js';
import errorHandler from './middleware/errorHandler.js';
import notFoundHandler from './middleware/notFoundHandler.js';

const app = express();
app.disable('x-powered-by');

// Trust Render / reverse proxy for secure cookies and client IP rate limiting
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration allowing only the configured customer/admin origins
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-cart-token', 'x-order-token'],
  })
);

// Body parsing middleware (preserve rawBody for Resend webhook signature verification)
app.use(
  express.json({
    limit: '3mb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '32kb' }));

// API Routes
app.use('/api/v1/health', healthRouter);
app.use('/api/v1/waitlist', waitlistRouter);
app.use('/api/v1/auth', requireShopEnabled, customerAuthRouter);
app.use('/api/v1/customers', requireShopEnabled, customersRouter);
app.use('/api/v1/products', requireShopEnabled, productsRouter);
app.use('/api/v1/admin/products', adminProductsRouter);
app.use('/api/v1/cart', requireShopEnabled, cartRouter);
app.use('/api/v1', requireShopEnabled, ordersRouter);
app.use('/api/v1/admin/orders', adminOrdersRouter);
app.use('/api/v1/admin/auth', adminAuthRouter);
app.use('/api/v1/admin/waitlist', adminWaitlistRouter);
app.use('/api/v1/admin/campaigns', adminCampaignsRouter);
app.use('/api/v1/admin/vouchers', adminVouchersRouter);
app.use('/api/v1/admin', adminManagementRouter);
app.use('/api/v1/webhooks', webhooksRouter);

// 404 Handler for unmatched routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

export default app;
