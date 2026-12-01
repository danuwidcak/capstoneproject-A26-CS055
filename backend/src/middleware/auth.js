import jwt from 'jsonwebtoken';
import { asyncHandler, HttpError } from '../utils/http-error.js';

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Sesi login tidak ditemukan. Silakan masuk kembali.');
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: String(payload.sub),
      name: payload.name,
      email: payload.email,
      role: payload.role,
    };
    if (req.user.role !== 'owner') throw new HttpError(403, 'Anda tidak memiliki akses ke fitur ini.');
    next();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, 'Token login tidak valid atau sudah kedaluwarsa. Silakan masuk kembali.');
  }
});
