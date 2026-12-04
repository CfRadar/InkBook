import { Router } from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { User } from '../models/user.js';
import { Settings } from '../models/settings.js';
import { AppError } from '../lib/errors.js';
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signAuthToken,
  type AuthRequest,
} from '../middleware/auth.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts, please try again later' } },
});

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be 3–20 characters')
    .max(20, 'Username must be 3–20 characters')
    .regex(/^[a-z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

authRouter.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { username, password } = registerSchema.parse(req.body);
    const existing = await User.findOne({ username }).lean();
    if (existing) {
      throw new AppError(409, 'USERNAME_TAKEN', 'That username is already taken');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ username, passwordHash });
    await Settings.create({ userId: user._id });

    const token = signAuthToken(user._id.toString());
    setAuthCookie(res, token);

    res.status(201).json({
      user: { id: user._id.toString(), username: user.username },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { username, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ username });
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password');
    }

    const token = signAuthToken(user._id.toString());
    setAuthCookie(res, token);

    res.json({
      user: { id: user._id.toString(), username: user.username },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.status(204).send();
});

authRouter.get('/me', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const user = await User.findById(req.userId).select('_id username').lean();
    if (!user) {
      clearAuthCookie(res);
      throw new AppError(401, 'UNAUTHORIZED', 'User not found');
    }
    res.json({
      user: { id: user._id.toString(), username: user.username },
    });
  } catch (err) {
    next(err);
  }
});
