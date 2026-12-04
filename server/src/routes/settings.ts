import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Settings } from '../models/settings.js';
import { parseObjectId } from '../lib/object-id.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

const patchSchema = z.object({
  defaultInk: z.enum(['black', 'blue', 'red', 'green']).optional(),
  paper: z.enum(['ruled', 'grid', 'dotted', 'plain']).optional(),
  theme: z.enum(['day', 'night']).optional(),
  fontFamily: z.enum(['Kalam', 'Patrick Hand', 'Caveat']).optional(),
  sidebarWidths: z
    .object({
      left: z.number().min(180).max(560),
      right: z.number().min(220).max(600),
    })
    .optional(),
  lastTopicId: z.string().nullable().optional(),
});

settingsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const settings = await Settings.findOneAndUpdate(
      { userId },
      { $setOnInsert: { userId } },
      { new: true, upsert: true },
    ).lean();

    res.json({
      settings: {
        defaultInk: settings.defaultInk,
        paper: settings.paper,
        theme: settings.theme,
        fontFamily: settings.fontFamily,
        sidebarWidths: settings.sidebarWidths,
        lastTopicId: settings.lastTopicId ? settings.lastTopicId.toString() : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

settingsRouter.patch('/', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const data = patchSchema.parse(req.body);
    const update: Record<string, unknown> = { ...data };
    if (data.lastTopicId !== undefined) {
      update.lastTopicId = data.lastTopicId ? parseObjectId(data.lastTopicId, 'lastTopicId') : null;
    }

    const settings = await Settings.findOneAndUpdate(
      { userId },
      { $set: update },
      { new: true, upsert: true },
    ).lean();

    res.json({
      settings: {
        defaultInk: settings.defaultInk,
        paper: settings.paper,
        theme: settings.theme,
        fontFamily: settings.fontFamily,
        sidebarWidths: settings.sidebarWidths,
        lastTopicId: settings.lastTopicId ? settings.lastTopicId.toString() : null,
      },
    });
  } catch (err) {
    next(err);
  }
});
