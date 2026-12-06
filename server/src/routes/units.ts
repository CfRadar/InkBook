import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Unit } from '../models/unit.js';
import { Subject } from '../models/subject.js';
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

const moveUnitSchema = z.object({
  targetSubjectId: z.string().optional(),
  promoteToSubject: z.boolean().optional(),
});

unitsRouter.post('/:id/move', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const unitId = parseObjectId(req.params.id, 'unitId');
    const data = moveUnitSchema.parse(req.body);

    const source = await Unit.findOne({ _id: unitId, userId, deletedAt: null });
    if (!source) {
      throw new AppError(404, 'NOT_FOUND', 'Unit not found');
    }

    let createdSubject: {
      id: string;
      name: string;
      color: string;
      order: number;
    } | null = null;

    if (data.promoteToSubject) {
      const lastSubj = await Subject.findOne({ userId, deletedAt: null }).sort({ order: -1 }).lean();
      const subjOrder = lastSubj ? lastSubj.order + 1 : 0;
      const newSubject = await Subject.create({
        userId,
        name: source.name,
        color: source.color,
        order: subjOrder,
      });
      source.subjectId = newSubject._id;
      source.order = 0;
      await source.save();
      await Topic.updateMany({ unitId: source._id, userId }, { $set: { subjectId: newSubject._id } });
      createdSubject = {
        id: newSubject._id.toString(),
        name: newSubject.name,
        color: newSubject.color,
        order: newSubject.order,
      };
    } else if (data.targetSubjectId) {
      const targetSubjObjId = parseObjectId(data.targetSubjectId, 'targetSubjectId');
      const targetSubject = await Subject.findOne({ _id: targetSubjObjId, userId, deletedAt: null }).lean();
      if (!targetSubject) {
        throw new AppError(404, 'NOT_FOUND', 'Target subject not found');
      }
      const lastUnit = await Unit.findOne({ subjectId: targetSubject._id, userId, deletedAt: null })
        .sort({ order: -1 })
        .lean();
      source.subjectId = targetSubject._id;
      source.order = lastUnit ? lastUnit.order + 1 : 0;
      await source.save();
      await Topic.updateMany({ unitId: source._id, userId }, { $set: { subjectId: targetSubject._id } });
    } else {
      throw new AppError(400, 'BAD_REQUEST', 'Provide targetSubjectId or promoteToSubject');
    }

    res.json({
      unit: {
        id: source._id.toString(),
        subjectId: source.subjectId.toString(),
        name: source.name,
        color: source.color,
        order: source.order,
      },
      createdSubject,
    });
  } catch (err) {
    next(err);
  }
});
