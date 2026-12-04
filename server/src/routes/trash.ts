import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Subject } from '../models/subject.js';
import { Unit } from '../models/unit.js';
import { Topic } from '../models/topic.js';
import { parseObjectId } from '../lib/object-id.js';
import {
  permanentlyDeleteSubject,
  permanentlyDeleteTopics,
  permanentlyDeleteUnit,
} from '../services/hierarchy-service.js';

export const trashRouter = Router();
trashRouter.use(requireAuth);

trashRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const [subjects, units, topics] = await Promise.all([
      Subject.find({ userId, deletedAt: { $ne: null } }).lean(),
      Unit.find({ userId, deletedAt: { $ne: null } }).lean(),
      Topic.find({ userId, deletedAt: { $ne: null } }).lean(),
    ]);

    res.json({
      items: [
        ...subjects.map((s) => ({ kind: 'subject', id: s._id.toString(), name: s.name, deletedAt: s.deletedAt })),
        ...units.map((u) => ({ kind: 'unit', id: u._id.toString(), name: u.name, deletedAt: u.deletedAt })),
        ...topics.map((t) => ({ kind: 'topic', id: t._id.toString(), name: t.name, deletedAt: t.deletedAt })),
      ],
    });
  } catch (err) {
    next(err);
  }
});

const restoreSchema = z.object({
  kind: z.enum(['subject', 'unit', 'topic']),
  id: z.string(),
});

trashRouter.post('/restore', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const { kind, id } = restoreSchema.parse(req.body);
    const oid = parseObjectId(id, 'id');

    if (kind === 'subject') {
      await Subject.updateOne({ _id: oid, userId }, { $set: { deletedAt: null } });
      await Unit.updateMany({ subjectId: oid, userId }, { $set: { deletedAt: null } });
      await Topic.updateMany({ subjectId: oid, userId }, { $set: { deletedAt: null } });
    } else if (kind === 'unit') {
      const unit = await Unit.findOneAndUpdate(
        { _id: oid, userId },
        { $set: { deletedAt: null } },
      ).lean();
      if (unit) {
        await Subject.updateOne({ _id: unit.subjectId, userId }, { $set: { deletedAt: null } });
        await Topic.updateMany({ unitId: oid, userId }, { $set: { deletedAt: null } });
      }
    } else {
      const topic = await Topic.findOneAndUpdate(
        { _id: oid, userId },
        { $set: { deletedAt: null } },
      ).lean();
      if (topic) {
        await Subject.updateOne({ _id: topic.subjectId, userId }, { $set: { deletedAt: null } });
        await Unit.updateOne({ _id: topic.unitId, userId }, { $set: { deletedAt: null } });
      }
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

trashRouter.delete('/:kind/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const oid = parseObjectId(req.params.id, 'id');
    const kind = req.params.kind;
    if (kind === 'subject') await permanentlyDeleteSubject(userId, oid);
    else if (kind === 'unit') await permanentlyDeleteUnit(userId, oid);
    else if (kind === 'topic') await permanentlyDeleteTopics(userId, [oid]);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
