import { Router } from 'express';
import requireAdminAuth from '../middleware/requireAdminAuth.js';
import requireTrustedAdminOrigin from '../middleware/requireTrustedAdminOrigin.js';
import {
  createCampaign,
  getCampaignById,
  getCampaignHistory,
  previewCampaign,
  retryCampaign,
  sendTestCampaignEmail,
} from '../controllers/adminCampaigns.controller.js';

const router = Router();

router.use(requireTrustedAdminOrigin, requireAdminAuth);

router.post('/preview', previewCampaign);
router.post('/test', sendTestCampaignEmail);
router.post('/', createCampaign);
router.get('/', getCampaignHistory);
router.get('/:id', getCampaignById);
router.post('/:id/retry', retryCampaign);

export default router;
