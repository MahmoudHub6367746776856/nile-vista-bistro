import { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './AppError';

export interface JwtUserPayload {
  id: string;
  email: string;
  role: Role;
}

interface VerifiedToken extends jwt.JwtPayload {
  email?: string;
  role?: Role;
}

export function signAccessToken(payload: JwtUserPayload): string {
  return jwt.sign(
    { email: payload.email, role: payload.role },
    env.JWT_SECRET,
    { algorithm: 'HS256', subject: payload.id, expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions['expiresIn'] },
  );
}

export function verifyAccessToken(token: string): JwtUserPayload {
  let decoded: VerifiedToken;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as VerifiedToken;
  } catch {
    throw new AppError(401, 'Invalid or expired access token');
  }

  if (!decoded.sub || !decoded.email || !decoded.role) {
    throw new AppError(401, 'Access token payload is incomplete');
  }

  return {
    id: decoded.sub,
    email: decoded.email,
    role: decoded.role,
  };
}

export function extractBearerToken(authorizationHeader?: string): string {
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'Missing or malformed Authorization header');
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();

  if (!token) {
    throw new AppError(401, 'Access token is missing');
  }

  return token;
}