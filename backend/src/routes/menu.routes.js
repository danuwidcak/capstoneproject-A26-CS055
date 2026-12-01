import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http-error.js';
import { createMenu, deleteMenu, listMenus, updateMenu } from '../services/menu.service.js';

const router = Router();

router.get('/', asyncHandler(async (_req, res) => {
  res.json(await listMenus());
}));

router.post('/', requireAuth, asyncHandler(async (req, res) => {
  res.status(201).json(await createMenu(req.body));
}));

router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  res.json(await updateMenu(req.params.id, req.body));
}));

router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  res.json(await deleteMenu(req.params.id));
}));

export default router;
