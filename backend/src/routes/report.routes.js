import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http-error.js';
import {
  getAiInsights,
  getDashboardAnalytics,
  getDashboardSummary,
  getDataScienceAnalytics,
} from '../services/report.service.js';

const router = Router();
router.use(requireAuth);

router.get('/summary', asyncHandler(async (_req, res) => {
  res.json(await getDashboardSummary());
}));

router.get('/analytics', asyncHandler(async (_req, res) => {
  res.json(await getDashboardAnalytics());
}));

router.get('/data-science', asyncHandler(async (_req, res) => {
  res.json(await getDataScienceAnalytics());
}));

router.get('/ai/insights', asyncHandler(async (_req, res) => {
  res.json(await getAiInsights());
}));

export default router;
