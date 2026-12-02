import { Router } from 'express';
import requireAdminAuth from '../middleware/requireAdminAuth.js';
import {
  getAdminSession,
  loginAdmin,
  logoutAdmin,
} from '../controllers/adminAuth.controller.js';

const router = Router();

router.post('/login', loginAdmin);
router.post('/logout', logoutAdmin);
router.get('/me', requireAdminAuth, getAdminSession);

export default router;
