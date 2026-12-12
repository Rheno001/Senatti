import { Router } from 'express';
import requireAdminAuth from '../middleware/requireAdminAuth.js';
import requireTrustedAdminOrigin from '../middleware/requireTrustedAdminOrigin.js';
import {
  getAdminSession,
  loginAdmin,
  logoutAdmin,
} from '../controllers/adminAuth.controller.js';

const router = Router();

router.post('/login', requireTrustedAdminOrigin, loginAdmin);
router.post('/logout', requireTrustedAdminOrigin, logoutAdmin);
router.get('/me', requireAdminAuth, getAdminSession);

export default router;
