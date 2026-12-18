import env from '../config/env.js';

export default function requireShopEnabled(req, res, next) {
  if (!env.SHOP_ENABLED) {
    return res.status(404).json({
      status: 'error',
      message: 'Shop is not available.',
    });
  }
  return next();
}
