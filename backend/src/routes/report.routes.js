import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http-error.js';
import { getAiInsights, getDashboardSummary } from '../services/report.service.js';

const router = Router();
router.use(requireAuth);

router.get('/summary', asyncHandler(async (_req, res) => {
  res.json(await getDashboardSummary());
}));

router.get('/ai/insights', asyncHandler(async (_req, res) => {
  res.json(await getAiInsights());
}));

export default router;
