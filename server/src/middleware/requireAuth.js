import { verifyToken } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';

// Expects the header "Authorization: Bearer <token>".
export function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'NOT_AUTHENTICATED', 'Please log in');
  }

  req.userId = verifyToken(token);
  next();
}
