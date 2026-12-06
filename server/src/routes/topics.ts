import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Topic } from '../models/topic.js';
import { Unit } from '../models/unit.js';
import { findPageAcrossPool, getWritePageModel } from '../models/page.js';
import { findQAAcrossPool, getWriteQAModel } from '../models/qa.js';
import { parseObjectId } from '../lib/object-id.js';
import { AppError } from '../lib/errors.js';
import { softDeleteTopic } from '../services/hierarchy-service.js';

export const topicsRouter = Router();
topicsRouter.use(requireAuth);

const updateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  pinned: z.boolean().optional(),
});

const reorderSchema = z.object({
  ids: z.array(z.string()).min(1),
});

topicsRouter.post('/reorder', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const { ids } = reorderSchema.parse(req.body);
    const ops = ids.map((id, idx) => ({
      updateOne: {
        filter: { _id: parseObjectId(id, 'topicId'), userId },
        update: { $set: { order: idx } },
      },
    }));
    await Topic.bulkWrite(ops);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

topicsRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    const data = updateSchema.parse(req.body);

    const topic = await Topic.findOneAndUpdate(
      { _id: topicId, userId, deletedAt: null },
      { $set: data },
      { new: true },
    ).lean();

    if (!topic) {
      throw new AppError(404, 'NOT_FOUND', 'Topic not found');
    }

    res.json({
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

topicsRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    await softDeleteTopic(userId, topicId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

topicsRouter.post('/:id/duplicate', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    const source = await Topic.findOne({ _id: topicId, userId, deletedAt: null }).lean();
    if (!source) {
      throw new AppError(404, 'NOT_FOUND', 'Topic not found');
    }

    const last = await Topic.findOne({ unitId: source.unitId, userId, deletedAt: null })
      .sort({ order: -1 })
      .lean();

    const copy = await Topic.create({
      userId,
      unitId: source.unitId,
      subjectId: source.subjectId,
      name: `${source.name} (Copy)`,
      type: source.type,
      color: source.color,
      order: last ? last.order + 1 : 0,
      pinned: false,
    });

    const [srcPageFound, srcQaFound] = await Promise.all([
      findPageAcrossPool(source._id),
      findQAAcrossPool(source._id),
    ]);

    if (srcPageFound) {
      const WritePage = await getWritePageModel();
      await WritePage.create({
        topicId: copy._id,
        userId,
        content: srcPageFound.doc.content,
        version: 1,
        searchText: srcPageFound.doc.searchText,
      });
    }
    if (srcQaFound) {
      const WriteQA = await getWriteQAModel();
      await WriteQA.create({
        topicId: copy._id,
        userId,
        content: srcQaFound.doc.content,
        version: 1,
        searchText: srcQaFound.doc.searchText,
      });
    }

    res.status(201).json({
      topic: {
        id: copy._id.toString(),
        unitId: copy.unitId.toString(),
        subjectId: copy.subjectId.toString(),
        name: copy.name,
        type: copy.type,
        color: copy.color,
        order: copy.order,
        pinned: copy.pinned,
      },
    });
  } catch (err) {
    next(err);
  }
});

const moveTopicSchema = z.object({
  targetUnitId: z.string().optional(),
  promoteToUnit: z.boolean().optional(),
});

topicsRouter.post('/:id/move', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    const data = moveTopicSchema.parse(req.body);

    const source = await Topic.findOne({ _id: topicId, userId, deletedAt: null });
    if (!source) {
      throw new AppError(404, 'NOT_FOUND', 'Topic not found');
    }

    let createdUnit: {
      id: string;
      subjectId: string;
      name: string;
      color: string;
      order: number;
    } | null = null;

    if (data.promoteToUnit) {
      const lastUnit = await Unit.findOne({ subjectId: source.subjectId, userId, deletedAt: null })
        .sort({ order: -1 })
        .lean();
      const unitOrder = lastUnit ? lastUnit.order + 1 : 0;
      const newUnit = await Unit.create({
        userId,
        subjectId: source.subjectId,
        name: source.name,
        color: source.color,
        order: unitOrder,
      });
      source.unitId = newUnit._id;
      source.order = 0;
      await source.save();
      createdUnit = {
        id: newUnit._id.toString(),
        subjectId: newUnit.subjectId.toString(),
        name: newUnit.name,
        color: newUnit.color,
        order: newUnit.order,
      };
    } else if (data.targetUnitId) {
      const targetUnitObjId = parseObjectId(data.targetUnitId, 'targetUnitId');
      const targetUnit = await Unit.findOne({ _id: targetUnitObjId, userId, deletedAt: null }).lean();
      if (!targetUnit) {
        throw new AppError(404, 'NOT_FOUND', 'Target unit not found');
      }
      const lastTopic = await Topic.findOne({ unitId: targetUnit._id, userId, deletedAt: null })
        .sort({ order: -1 })
        .lean();
      source.unitId = targetUnit._id;
      source.subjectId = targetUnit.subjectId;
      source.order = lastTopic ? lastTopic.order + 1 : 0;
      await source.save();
    } else {
      throw new AppError(400, 'BAD_REQUEST', 'Provide targetUnitId or promoteToUnit');
    }

    res.json({
      topic: {
        id: source._id.toString(),
        unitId: source.unitId.toString(),
        subjectId: source.subjectId.toString(),
        name: source.name,
        type: source.type,
        color: source.color,
        order: source.order,
        pinned: source.pinned,
      },
      createdUnit,
    });
  } catch (err) {
    next(err);
  }
});
