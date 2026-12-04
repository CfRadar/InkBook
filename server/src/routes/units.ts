import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Unit } from '../models/unit.js';
import { Topic } from '../models/topic.js';
import { parseObjectId } from '../lib/object-id.js';
import { AppError } from '../lib/errors.js';
import { softDeleteUnit } from '../services/hierarchy-service.js';

export const unitsRouter = Router();
unitsRouter.use(requireAuth);

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const createTopicSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(160),
  type: z.enum(['NOTES', 'PYQ']).default('NOTES'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const reorderSchema = z.object({
  ids: z.array(z.string()).min(1),
});

unitsRouter.post('/reorder', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const { ids } = reorderSchema.parse(req.body);
    const ops = ids.map((id, idx) => ({
      updateOne: {
        filter: { _id: parseObjectId(id, 'unitId'), userId },
        update: { $set: { order: idx } },
      },
    }));
    await Unit.bulkWrite(ops);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

unitsRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const unitId = parseObjectId(req.params.id, 'unitId');
    const data = updateSchema.parse(req.body);

    const unit = await Unit.findOneAndUpdate(
      { _id: unitId, userId, deletedAt: null },
      { $set: data },
      { new: true },
    ).lean();

    if (!unit) {
      throw new AppError(404, 'NOT_FOUND', 'Unit not found');
    }

    res.json({
      unit: {
        id: unit._id.toString(),
        subjectId: unit.subjectId.toString(),
        name: unit.name,
        color: unit.color,
        order: unit.order,
      },
    });
  } catch (err) {
    next(err);
  }
});

unitsRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const unitId = parseObjectId(req.params.id, 'unitId');
    await softDeleteUnit(userId, unitId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

unitsRouter.post('/:id/topics', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const unitId = parseObjectId(req.params.id, 'unitId');
    const data = createTopicSchema.parse(req.body);

    const unit = await Unit.findOne({ _id: unitId, userId, deletedAt: null }).lean();
    if (!unit) {
      throw new AppError(404, 'NOT_FOUND', 'Unit not found');
    }

    const last = await Topic.findOne({ unitId, userId, deletedAt: null })
      .sort({ order: -1 })
      .lean();
    const order = last ? last.order + 1 : 0;

    const topic = await Topic.create({
      userId,
      unitId,
      subjectId: unit.subjectId,
      name: data.name,
      type: data.type,
      color: data.color ?? (data.type === 'PYQ' ? '#f9d6d5' : '#fff3b0'),
      order,
      pinned: false,
    });

    res.status(201).json({
      topic: {
        id: topic._id.toString(),
        unitId: topic.unitId.toString(),
        subjectId: topic.subjectId.toString(),
        name: topic.name,
        type: topic.type,
        color: topic.color,
        order: topic.order,
        pinned: topic.pinned,
      },
    });
  } catch (err) {
    next(err);
  }
});
