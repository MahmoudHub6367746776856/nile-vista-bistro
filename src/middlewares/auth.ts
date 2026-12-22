import type { RequestHandler } from 'express';
import { extractBearerToken, verifyAccessToken } from '../utils/jwtUtils';

export const authenticateToken: RequestHandler = (req, _res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    req.user = verifyAccessToken(token);
    next();
  } catch (error) {
    next(error);
  }
};