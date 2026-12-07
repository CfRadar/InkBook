import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { findUploadAcrossPool, getWriteUploadModel } from '../models/upload.js';
import { Share } from '../models/share.js';
import { parseObjectId } from '../lib/object-id.js';
import { AppError } from '../lib/errors.js';

export const uploadsRouter = Router();
uploadsRouter.use(requireAuth);

const ALLOWED_MIME = new Map<string, string>([
  ['image/png', 'png'],
  ['image/jpeg', 'jpg'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

uploadsRouter.post('/', upload.single('file'), async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const file = req.file;
    if (!file) {
      throw new AppError(400, 'NO_FILE', 'Image file is required');
    }

    const ext = ALLOWED_MIME.get(file.mimetype);
    if (!ext) {
      throw new AppError(400, 'INVALID_MIME', 'Only PNG, JPEG, WEBP, and GIF images are allowed');
    }

    // Strip EXIF and verify image integrity via sharp
    let processedBuffer: Buffer;
    try {
      const pipeline = sharp(file.buffer, { animated: ext === 'gif' }).rotate();
      if (ext === 'png') processedBuffer = await pipeline.png().toBuffer();
      else if (ext === 'jpg') processedBuffer = await pipeline.jpeg({ quality: 90 }).toBuffer();
      else if (ext === 'webp') processedBuffer = await pipeline.webp({ quality: 90 }).toBuffer();
      else processedBuffer = await pipeline.gif().toBuffer();
    } catch {
      throw new AppError(400, 'INVALID_IMAGE', 'Corrupted or unsupported image file');
    }

    const filename = `${crypto.randomUUID()}.${ext}`;

    const UploadModel = await getWriteUploadModel();
    const doc = await UploadModel.create({
      userId,
      filename,
      mime: file.mimetype,
      size: processedBuffer.length,
      data: processedBuffer,
    });

    res.status(201).json({
      id: doc._id.toString(),
      url: `/api/uploads/${doc._id.toString()}`,
    });
  } catch (err) {
    next(err);
  }
});

uploadsRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const uploadId = parseObjectId(req.params.id, 'uploadId');
    const found = await findUploadAcrossPool(uploadId);
    const doc = found?.doc;
    if (!doc || !doc.data) {
      throw new AppError(404, 'NOT_FOUND', 'Upload not found');
    }

    if (!doc.userId.equals(userId)) {
      const shares = await Share.find({
        ownerId: doc.userId,
        sharedWithId: userId,
        hidden: { $ne: true },
      }).lean();
      if (shares.length === 0) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have access to this file');
      }
      const hasAllShare = shares.some((s) => s.scopeType === 'ALL');
      if (!hasAllShare) {
        const { Topic } = await import('../models/topic.js');
        const { getAllPageModels } = await import('../models/page.js');
        const { getAllQAModels } = await import('../models/qa.js');
        const subjectIds = shares.filter((s) => s.scopeType === 'SUBJECT' && s.scopeId).map((s) => s.scopeId!);
        const unitIds = shares.filter((s) => s.scopeType === 'UNIT' && s.scopeId).map((s) => s.scopeId!);
        const topicIds = shares.filter((s) => s.scopeType === 'TOPIC' && s.scopeId).map((s) => s.scopeId!);
        const sharedTopics = await Topic.find({
          userId: doc.userId,
          deletedAt: null,
          $or: [
            ...(subjectIds.length ? [{ subjectId: { $in: subjectIds } }] : []),
            ...(unitIds.length ? [{ unitId: { $in: unitIds } }] : []),
            ...(topicIds.length ? [{ _id: { $in: topicIds } }] : []),
          ],
        })
          .select('_id')
          .lean();
        const sharedTopicIds = sharedTopics.map((t) => t._id);
        const needle = uploadId.toString();
        const [pages, qas] = await Promise.all([
          Promise.all(getAllPageModels().map((m) => m.find({ topicId: { $in: sharedTopicIds } }).select('content').lean())),
          Promise.all(getAllQAModels().map((m) => m.find({ topicId: { $in: sharedTopicIds } }).select('content').lean())),
        ]);
        const referenced = [...pages.flat(), ...qas.flat()].some((d) =>
          JSON.stringify(d.content).includes(needle),
        );
        if (!referenced) {
          throw new AppError(403, 'FORBIDDEN', 'You do not have access to this file');
        }
      }
    }

    const etag = `"${uploadId.toString()}"`;
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }

    const raw = doc.data as unknown;
    const buffer = Buffer.isBuffer(raw)
      ? raw
      : Buffer.from((raw as { buffer: Uint8Array }).buffer);

    res.setHeader('Content-Type', doc.mime);
    res.setHeader('ETag', etag);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});
