import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Subject } from '../models/subject.js';
import { Unit } from '../models/unit.js';
import { parseObjectId } from '../lib/object-id.js';
import { AppError } from '../lib/errors.js';
import { softDeleteSubject } from '../services/hierarchy-service.js';

export const subjectsRouter = Router();
subjectsRouter.use(requireAuth);

const createSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const reorderSchema = z.object({
  ids: z.array(z.string()).min(1),
});

subjectsRouter.post('/', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const data = createSchema.parse(req.body);
    const last = await Subject.findOne({ userId, deletedAt: null }).sort({ order: -1 }).lean();
    const order = last ? last.order + 1 : 0;

    const subject = await Subject.create({
      userId,
      name: data.name,
      color: data.color ?? '#d6e6fa',
      order,
    });

    res.status(201).json({
      subject: {
        id: subject._id.toString(),
        name: subject.name,
        color: subject.color,
        order: subject.order,
      },
    });
  } catch (err) {
    next(err);
  }
});

subjectsRouter.post('/reorder', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const { ids } = reorderSchema.parse(req.body);
    const ops = ids.map((id, idx) => ({
      updateOne: {
        filter: { _id: parseObjectId(id, 'subjectId'), userId },
        update: { $set: { order: idx } },
      },
    }));
    await Subject.bulkWrite(ops);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

subjectsRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const subjectId = parseObjectId(req.params.id, 'subjectId');
    const data = updateSchema.parse(req.body);

    const subject = await Subject.findOneAndUpdate(
      { _id: subjectId, userId, deletedAt: null },
      { $set: data },
      { new: true },
    ).lean();

    if (!subject) {
      throw new AppError(404, 'NOT_FOUND', 'Subject not found');
    }

    res.json({
      subject: {
        id: subject._id.toString(),
        name: subject.name,
        color: subject.color,
        order: subject.order,
      },
    });
  } catch (err) {
    next(err);
  }
});

subjectsRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const subjectId = parseObjectId(req.params.id, 'subjectId');
    await softDeleteSubject(userId, subjectId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

subjectsRouter.post('/:id/units', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const subjectId = parseObjectId(req.params.id, 'subjectId');
    const data = createSchema.parse(req.body);

    const subject = await Subject.findOne({ _id: subjectId, userId, deletedAt: null }).lean();
    if (!subject) {
      throw new AppError(404, 'NOT_FOUND', 'Subject not found');
    }

    const last = await Unit.findOne({ subjectId, userId, deletedAt: null })
      .sort({ order: -1 })
      .lean();
    const order = last ? last.order + 1 : 0;

    const unit = await Unit.create({
      userId,
      subjectId,
      name: data.name,
      color: data.color ?? '#d4efd2',
      order,
    });

    res.status(201).json({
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
