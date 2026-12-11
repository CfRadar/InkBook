import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { assertCanRead, assertCanWrite } from '../middleware/access.js';
import { parseObjectId } from '../lib/object-id.js';
import { findQAAcrossPool, getWriteQAModel } from '../models/qa.js';
import { extractQASearchText } from '../lib/search-text.js';
import { AppError } from '../lib/errors.js';

export const qaRouter = Router();
qaRouter.use(requireAuth);

const defaultQAContent = () => ({
  version: 1,
  items: [],
  floating: [],
});

const putQASchema = z.object({
  content: z.record(z.unknown()),
  baseVersion: z.number().int().min(1),
});

qaRouter.get('/:id/qa', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    const { topic, readOnly } = await assertCanRead(userId, topicId);

    const existing = await findQAAcrossPool(topicId);
    const qa = existing
      ? existing.doc
      : await (
          await getWriteQAModel()
        ).findOneAndUpdate(
          { topicId },
          {
            $setOnInsert: {
              topicId,
              userId: topic.userId,
              content: defaultQAContent(),
              version: 1,
              searchText: '',
            },
          },
          { new: true, upsert: true },
        ).lean();

    const sinceVersion = Number(req.query.sinceVersion);
    if (Number.isFinite(sinceVersion) && sinceVersion === qa.version) {
      res.json({ unchanged: true, version: qa.version });
      return;
    }

    res.json({
      qa: {
        topicId: qa.topicId.toString(),
        content: qa.content,
        version: qa.version,
        readOnly,
      },
    });
  } catch (err) {
    next(err);
  }
});

qaRouter.put('/:id/qa', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    await assertCanWrite(userId, topicId);

    const { content, baseVersion } = putQASchema.parse(req.body);
    const searchText = extractQASearchText(content);

    const existing = await findQAAcrossPool(topicId);
    const targetModel = existing ? existing.model : await getWriteQAModel();

    const updated = await targetModel
      .findOneAndUpdate(
        { topicId, version: baseVersion },
        { $set: { content, searchText }, $inc: { version: 1 } },
        { new: true },
      )
      .lean();

    if (!updated) {
      const current = await targetModel.findOne({ topicId }).select('version').lean();
      if (!current) {
        throw new AppError(404, 'NOT_FOUND', 'Q&A document not found');
      }
      throw new AppError(
        409,
        'VERSION_CONFLICT',
        `Newer version (${current.version}) is available`,
      );
    }

    res.json({
      qa: {
        topicId: updated.topicId.toString(),
        content: updated.content,
        version: updated.version,
        readOnly: false,
      },
    });
  } catch (err) {
    next(err);
  }
});
