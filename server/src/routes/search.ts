import { Router } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { Topic } from '../models/topic.js';
import { getAllPageModels } from '../models/page.js';
import { getAllQAModels } from '../models/qa.js';

export const searchRouter = Router();
searchRouter.use(requireAuth);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

searchRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.json({ results: [] });
      return;
    }

    const regex = new RegExp(escapeRegex(q), 'i');

    const activeTopics = await Topic.find({ userId, deletedAt: null }).lean();
    const activeTopicIds = activeTopics.map((t) => t._id);
    const activeTopicMap = new Map(activeTopics.map((t) => [t._id.toString(), t]));

    const topics = activeTopics.filter((t) => regex.test(t.name)).slice(0, 20);
    const [pageLists, qaLists] =
      activeTopicIds.length > 0
        ? await Promise.all([
            Promise.all(
              getAllPageModels().map((m) =>
                m.find({ userId, topicId: { $in: activeTopicIds }, searchText: regex }).limit(20).lean(),
              ),
            ),
            Promise.all(
              getAllQAModels().map((m) =>
                m.find({ userId, topicId: { $in: activeTopicIds }, searchText: regex }).limit(20).lean(),
              ),
            ),
          ])
        : [[], []];
    const pages = pageLists.flat();
    const qas = qaLists.flat();

    const topicIds = new Set<string>();
    const results: Array<{
      topicId: string;
      subjectId: string;
      unitId: string;
      name: string;
      type: string;
      snippet: string;
    }> = [];

    for (const t of topics) {
      const id = t._id.toString();
      topicIds.add(id);
      results.push({
        topicId: id,
        subjectId: t.subjectId.toString(),
        unitId: t.unitId.toString(),
        name: t.name,
        type: t.type,
        snippet: 'Topic title match',
      });
    }

    const topicMap = activeTopicMap;

    for (const p of pages) {
      const tid = p.topicId.toString();
      if (topicIds.has(tid)) continue;
      const t = topicMap.get(tid);
      if (!t) continue;
      topicIds.add(tid);
      results.push({
        topicId: tid,
        subjectId: t.subjectId.toString(),
        unitId: t.unitId.toString(),
        name: t.name,
        type: t.type,
        snippet: p.searchText.slice(0, 120),
      });
    }

    for (const qa of qas) {
      const tid = qa.topicId.toString();
      if (topicIds.has(tid)) continue;
      const t = topicMap.get(tid);
      if (!t) continue;
      topicIds.add(tid);
      results.push({
        topicId: tid,
        subjectId: t.subjectId.toString(),
        unitId: t.unitId.toString(),
        name: t.name,
        type: t.type,
        snippet: qa.searchText.slice(0, 120),
      });
    }

    res.json({ results });
  } catch (err) {
    next(err);
  }
});
