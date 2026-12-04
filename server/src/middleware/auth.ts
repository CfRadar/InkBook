import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../lib/env.js';
import { AppError } from '../lib/errors.js';

export const AUTH_COOKIE_NAME = 'inkbook_token';

export interface AuthRequest extends Request {
  userId?: mongoose.Types.ObjectId;
}

interface JwtPayload {
  sub: string;
}

export function signAuthToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: '7d' });
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
}

export function requireAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  if (!token) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    if (!decoded.sub || !mongoose.isValidObjectId(decoded.sub)) {
      next(new AppError(401, 'UNAUTHORIZED', 'Invalid session'));
      return;
    }
    req.userId = new mongoose.Types.ObjectId(decoded.sub);
    next();
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Session expired or invalid'));
  }
}
