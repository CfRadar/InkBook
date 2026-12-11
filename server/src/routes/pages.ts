import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { assertCanRead, assertCanWrite } from '../middleware/access.js';
import { parseObjectId } from '../lib/object-id.js';
import { findPageAcrossPool, getWritePageModel } from '../models/page.js';
import { extractPageSearchText } from '../lib/search-text.js';
import { AppError } from '../lib/errors.js';

export const pagesRouter = Router();
pagesRouter.use(requireAuth);

const defaultPageContent = () => ({
  version: 1,
  blocks: [
    {
      id: `blk_${Date.now().toString(36)}`,
      color: '#fff3b0',
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
  ],
  floating: [],
  ink: 'black',
  paper: 'plain',
});

const putPageSchema = z.object({
  content: z.record(z.unknown()),
  baseVersion: z.number().int().min(1),
});

pagesRouter.get('/:id/page', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    const { topic, readOnly } = await assertCanRead(userId, topicId);

    const existing = await findPageAcrossPool(topicId);
    const page = existing
      ? existing.doc
      : await (
          await getWritePageModel()
        ).findOneAndUpdate(
          { topicId },
          {
            $setOnInsert: {
              topicId,
              userId: topic.userId,
              content: defaultPageContent(),
              version: 1,
              searchText: '',
            },
          },
          { new: true, upsert: true },
        ).lean();

    const sinceVersion = Number(req.query.sinceVersion);
    if (Number.isFinite(sinceVersion) && sinceVersion === page.version) {
      res.json({ unchanged: true, version: page.version });
      return;
    }

    res.json({
      page: {
        topicId: page.topicId.toString(),
        content: page.content,
        version: page.version,
        readOnly,
      },
    });
  } catch (err) {
    next(err);
  }
});

pagesRouter.put('/:id/page', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const topicId = parseObjectId(req.params.id, 'topicId');
    await assertCanWrite(userId, topicId);

    const { content, baseVersion } = putPageSchema.parse(req.body);
    const searchText = extractPageSearchText(content);

    const existing = await findPageAcrossPool(topicId);
    const targetModel = existing ? existing.model : await getWritePageModel();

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
        throw new AppError(404, 'NOT_FOUND', 'Page not found');
      }
      throw new AppError(
        409,
        'VERSION_CONFLICT',
        `Newer version (${current.version}) is available`,
      );
    }

    res.json({
      page: {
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
