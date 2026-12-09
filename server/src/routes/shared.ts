import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { assertCanRead } from '../middleware/access.js';
import { parseObjectId } from '../lib/object-id.js';
import { Share } from '../models/share.js';
import { Subject } from '../models/subject.js';
import { Unit } from '../models/unit.js';
import { Topic } from '../models/topic.js';
import { findPageAcrossPool } from '../models/page.js';
import { findQAAcrossPool } from '../models/qa.js';

export const sharedRouter = Router();
sharedRouter.use(requireAuth);

sharedRouter.get('/tree', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const shares = await Share.find({ sharedWithId: userId, hidden: false })
      .populate('ownerId', 'username')
      .lean();

    const byOwner = new Map<
      string,
      {
        ownerId: mongoose.Types.ObjectId;
        ownerUsername: string;
        all: boolean;
        subjectIds: Set<string>;
        unitIds: Set<string>;
        topicIds: Set<string>;
      }
    >();

    for (const s of shares) {
      const ownerObj = s.ownerId as unknown as { _id: mongoose.Types.ObjectId; username: string };
      if (!ownerObj?._id) continue;
      const key = ownerObj._id.toString();
      if (!byOwner.has(key)) {
        byOwner.set(key, {
          ownerId: ownerObj._id,
          ownerUsername: ownerObj.username,
          all: false,
          subjectIds: new Set(),
          unitIds: new Set(),
          topicIds: new Set(),
        });
      }
      const entry = byOwner.get(key)!;
      if (s.scopeType === 'ALL') entry.all = true;
      else if (s.scopeType === 'SUBJECT' && s.scopeId) entry.subjectIds.add(s.scopeId.toString());
      else if (s.scopeType === 'UNIT' && s.scopeId) entry.unitIds.add(s.scopeId.toString());
      else if (s.scopeType === 'TOPIC' && s.scopeId) entry.topicIds.add(s.scopeId.toString());
    }

    const ownerIds = Array.from(byOwner.values()).map((e) => e.ownerId);
    const [allSubjectsPool, allUnitsPool, allTopicsPool] =
      ownerIds.length > 0
        ? await Promise.all([
            Subject.find({ userId: { $in: ownerIds }, deletedAt: null }).sort({ order: 1 }).lean(),
            Unit.find({ userId: { $in: ownerIds }, deletedAt: null }).sort({ order: 1 }).lean(),
            Topic.find({ userId: { $in: ownerIds }, deletedAt: null }).sort({ order: 1 }).lean(),
          ])
        : [[], [], []];

    const groups = [];
    for (const entry of byOwner.values()) {
      const oid = entry.ownerId.toString();
      const allSubjects = allSubjectsPool.filter((s) => s.userId.toString() === oid);
      const allUnits = allUnitsPool.filter((u) => u.userId.toString() === oid);
      const allTopics = allTopicsPool.filter((t) => t.userId.toString() === oid);

      const visibleTopics = allTopics.filter(
        (t) =>
          entry.all ||
          entry.subjectIds.has(t.subjectId.toString()) ||
          entry.unitIds.has(t.unitId.toString()) ||
          entry.topicIds.has(t._id.toString()),
      );

      const visibleUnitIds = new Set(visibleTopics.map((t) => t.unitId.toString()));
      const visibleUnits = allUnits.filter(
        (u) =>
          entry.all ||
          entry.subjectIds.has(u.subjectId.toString()) ||
          entry.unitIds.has(u._id.toString()) ||
          visibleUnitIds.has(u._id.toString()),
      );

      const visibleSubjectIds = new Set(visibleUnits.map((u) => u.subjectId.toString()));
      const visibleSubjects = allSubjects.filter(
        (s) =>
          entry.all ||
          entry.subjectIds.has(s._id.toString()) ||
          visibleSubjectIds.has(s._id.toString()),
      );

      if (visibleTopics.length > 0 || visibleSubjects.length > 0) {
        groups.push({
          owner: { id: entry.ownerId.toString(), username: entry.ownerUsername },
          subjects: visibleSubjects.map((s) => ({
            id: s._id.toString(),
            name: s.name,
            color: s.color,
            order: s.order,
          })),
          units: visibleUnits.map((u) => ({
            id: u._id.toString(),
            subjectId: u.subjectId.toString(),
            name: u.name,
            color: u.color,
            order: u.order,
          })),
          topics: visibleTopics.map((t) => ({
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
      }
    }

    res.json({ groups });
  } catch (err) {
    next(err);
  }
});

sharedRouter.get('/topics/:id/page', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    await assertCanRead(userId, topicId);

    const found = await findPageAcrossPool(topicId);
    const page = found?.doc;
    const currentVersion = page?.version ?? 1;
    const sinceVersion = Number(req.query.sinceVersion);
    if (Number.isFinite(sinceVersion) && sinceVersion === currentVersion) {
      res.json({ unchanged: true, version: currentVersion });
      return;
    }

    res.json({
      page: {
        topicId: topicId.toString(),
        content: page?.content ?? {
          version: 1,
          blocks: [],
          floating: [],
          ink: 'black',
          paper: 'plain',
        },
        version: currentVersion,
        readOnly: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

sharedRouter.get('/topics/:id/qa', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    await assertCanRead(userId, topicId);

    const found = await findQAAcrossPool(topicId);
    const qa = found?.doc;
    const currentVersion = qa?.version ?? 1;
    const sinceVersion = Number(req.query.sinceVersion);
    if (Number.isFinite(sinceVersion) && sinceVersion === currentVersion) {
      res.json({ unchanged: true, version: currentVersion });
      return;
    }

    res.json({
      qa: {
        topicId: topicId.toString(),
        content: qa?.content ?? { version: 1, items: [], floating: [] },
        version: qa?.version ?? 1,
        readOnly: true,
      },
    });
  } catch (err) {
    next(err);
  }
});
