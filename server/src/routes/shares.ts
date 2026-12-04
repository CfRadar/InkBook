import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Share } from '../models/share.js';
import { User } from '../models/user.js';
import { Subject } from '../models/subject.js';
import { Unit } from '../models/unit.js';
import { Topic } from '../models/topic.js';
import { parseObjectId } from '../lib/object-id.js';
import { AppError } from '../lib/errors.js';

export const sharesRouter = Router();
sharesRouter.use(requireAuth);

const createShareSchema = z.object({
  username: z.string().trim().toLowerCase().min(1),
  scopeType: z.enum(['ALL', 'SUBJECT', 'UNIT', 'TOPIC']),
  scopeId: z.string().optional().nullable(),
});

sharesRouter.post('/', async (req: AuthRequest, res, next) => {
  try {
    const ownerId = req.userId!;
    const { username, scopeType, scopeId } = createShareSchema.parse(req.body);

    const targetUser = await User.findOne({ username }).select('_id username').lean();
    if (!targetUser) {
      throw new AppError(404, 'USER_NOT_FOUND', `User "${username}" not found`);
    }
    if (targetUser._id.equals(ownerId)) {
      throw new AppError(400, 'INVALID_SHARE', 'Cannot share a notebook with yourself');
    }

    let resolvedScopeId = null;
    if (scopeType !== 'ALL') {
      resolvedScopeId = parseObjectId(scopeId ?? undefined, 'scopeId');
      if (scopeType === 'SUBJECT') {
        const s = await Subject.exists({ _id: resolvedScopeId, userId: ownerId, deletedAt: null });
        if (!s) throw new AppError(404, 'NOT_FOUND', 'Subject not found');
      } else if (scopeType === 'UNIT') {
        const u = await Unit.exists({ _id: resolvedScopeId, userId: ownerId, deletedAt: null });
        if (!u) throw new AppError(404, 'NOT_FOUND', 'Unit not found');
      } else if (scopeType === 'TOPIC') {
        const t = await Topic.exists({ _id: resolvedScopeId, userId: ownerId, deletedAt: null });
        if (!t) throw new AppError(404, 'NOT_FOUND', 'Topic not found');
      }
    }

    const share = await Share.findOneAndUpdate(
      {
        ownerId,
        sharedWithId: targetUser._id,
        scopeType,
        scopeId: resolvedScopeId,
      },
      { $set: { hidden: false } },
      { new: true, upsert: true },
    ).lean();

    res.status(201).json({
      share: {
        id: share._id.toString(),
        username: targetUser.username,
        scopeType: share.scopeType,
        scopeId: share.scopeId ? share.scopeId.toString() : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

sharesRouter.get('/outgoing', async (req: AuthRequest, res, next) => {
  try {
    const ownerId = req.userId!;
    const shares = await Share.find({ ownerId }).populate('sharedWithId', 'username').lean();
    res.json({
      shares: shares.map((s) => ({
        id: s._id.toString(),
        username:
          s.sharedWithId && typeof s.sharedWithId === 'object' && 'username' in s.sharedWithId
            ? String((s.sharedWithId as { username: string }).username)
            : 'unknown',
        scopeType: s.scopeType,
        scopeId: s.scopeId ? s.scopeId.toString() : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

sharesRouter.get('/incoming', async (req: AuthRequest, res, next) => {
  try {
    const sharedWithId = req.userId!;
    const shares = await Share.find({ sharedWithId, hidden: false })
      .populate('ownerId', 'username')
      .lean();
    res.json({
      shares: shares.map((s) => ({
        id: s._id.toString(),
        ownerUsername:
          s.ownerId && typeof s.ownerId === 'object' && 'username' in s.ownerId
            ? String((s.ownerId as { username: string }).username)
            : 'unknown',
        scopeType: s.scopeType,
        scopeId: s.scopeId ? s.scopeId.toString() : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

sharesRouter.patch('/:id/hide', async (req: AuthRequest, res, next) => {
  try {
    const sharedWithId = req.userId!;
    const shareId = parseObjectId(req.params.id, 'shareId');
    const updated = await Share.findOneAndUpdate(
      { _id: shareId, sharedWithId },
      { $set: { hidden: true } },
      { new: true },
    ).lean();
    if (!updated) throw new AppError(404, 'NOT_FOUND', 'Share not found');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

sharesRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const ownerId = req.userId!;
    const shareId = parseObjectId(req.params.id, 'shareId');
    const deleted = await Share.deleteOne({ _id: shareId, ownerId });
    if (deleted.deletedCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Share not found');
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
