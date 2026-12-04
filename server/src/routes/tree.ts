import { Router } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Subject } from '../models/subject.js';
import { Unit } from '../models/unit.js';
import { Topic } from '../models/topic.js';

export const treeRouter = Router();
treeRouter.use(requireAuth);

treeRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const [subjects, units, topics] = await Promise.all([
      Subject.find({ userId, deletedAt: null }).sort({ order: 1, createdAt: 1 }).lean(),
      Unit.find({ userId, deletedAt: null }).sort({ order: 1, createdAt: 1 }).lean(),
      Topic.find({ userId, deletedAt: null }).sort({ order: 1, createdAt: 1 }).lean(),
    ]);

    res.json({
      subjects: subjects.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        color: s.color,
        order: s.order,
      })),
      units: units.map((u) => ({
        id: u._id.toString(),
        subjectId: u.subjectId.toString(),
        name: u.name,
        color: u.color,
        order: u.order,
      })),
      topics: topics.map((t) => ({
        id: t._id.toString(),
        unitId: t.unitId.toString(),
        subjectId: t.subjectId.toString(),
        name: t.name,
        type: t.type,
        color: t.color,
        order: t.order,
        pinned: t.pinned,
      })),
    });
  } catch (err) {
    next(err);
  }
});
