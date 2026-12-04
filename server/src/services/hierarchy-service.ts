import mongoose from 'mongoose';
import { Subject } from '../models/subject.js';
import { Unit } from '../models/unit.js';
import { Topic } from '../models/topic.js';
import { getAllPageModels } from '../models/page.js';
import { getAllQAModels } from '../models/qa.js';
import { getAllUploadModels } from '../models/upload.js';
import { AppError } from '../lib/errors.js';

/**
 * Soft-deletes a topic (marks deletedAt) so it can be restored from Trash.
 */
export async function softDeleteTopic(
  userId: mongoose.Types.ObjectId,
  topicId: mongoose.Types.ObjectId,
): Promise<void> {
  const res = await Topic.updateOne(
    { _id: topicId, userId, deletedAt: null },
    { $set: { deletedAt: new Date() } },
  );
  if (res.matchedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Topic not found');
  }
}

/**
 * Soft-deletes a unit and all its child topics.
 */
export async function softDeleteUnit(
  userId: mongoose.Types.ObjectId,
  unitId: mongoose.Types.ObjectId,
): Promise<void> {
  const now = new Date();
  const res = await Unit.updateOne(
    { _id: unitId, userId, deletedAt: null },
    { $set: { deletedAt: now } },
  );
  if (res.matchedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Unit not found');
  }
  await Topic.updateMany({ unitId, userId, deletedAt: null }, { $set: { deletedAt: now } });
}

/**
 * Soft-deletes a subject and all its child units & topics.
 */
export async function softDeleteSubject(
  userId: mongoose.Types.ObjectId,
  subjectId: mongoose.Types.ObjectId,
): Promise<void> {
  const now = new Date();
  const res = await Subject.updateOne(
    { _id: subjectId, userId, deletedAt: null },
    { $set: { deletedAt: now } },
  );
  if (res.matchedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Subject not found');
  }
  await Unit.updateMany({ subjectId, userId, deletedAt: null }, { $set: { deletedAt: now } });
  await Topic.updateMany({ subjectId, userId, deletedAt: null }, { $set: { deletedAt: now } });
}

function collectUploadIds(doc: unknown, out: Set<string>): void {
  if (!doc || typeof doc !== 'object') return;
  const obj = doc as Record<string, unknown>;
  if (Array.isArray(obj.floating)) {
    for (const item of obj.floating) {
      if (item && typeof item === 'object' && (item as Record<string, unknown>).type === 'image') {
        const src = (item as Record<string, unknown>).src;
        if (typeof src === 'string') {
          const match = src.match(/\/api\/uploads\/([a-f0-9]{24})/i);
          if (match?.[1]) out.add(match[1]);
        }
      }
    }
  }
}

/**
 * Permanently deletes topics and cascades to pages, qas, and unreferenced uploads.
 */
export async function permanentlyDeleteTopics(
  userId: mongoose.Types.ObjectId,
  topicIds: mongoose.Types.ObjectId[],
): Promise<void> {
  if (topicIds.length === 0) return;

  const pageModels = getAllPageModels();
  const qaModels = getAllQAModels();
  const uploadModels = getAllUploadModels();

  const [pageLists, qaLists] = await Promise.all([
    Promise.all(pageModels.map((m) => m.find({ topicId: { $in: topicIds }, userId }).lean())),
    Promise.all(qaModels.map((m) => m.find({ topicId: { $in: topicIds }, userId }).lean())),
  ]);

  const uploadIds = new Set<string>();
  for (const p of pageLists.flat()) collectUploadIds(p.content, uploadIds);
  for (const q of qaLists.flat()) collectUploadIds(q.content, uploadIds);

  await Promise.all([
    ...pageModels.map((m) => m.deleteMany({ topicId: { $in: topicIds }, userId })),
    ...qaModels.map((m) => m.deleteMany({ topicId: { $in: topicIds }, userId })),
    Topic.deleteMany({ _id: { $in: topicIds }, userId }),
  ]);

  if (uploadIds.size > 0) {
    const objectIds = Array.from(uploadIds).map((id) => new mongoose.Types.ObjectId(id));
    await Promise.all(
      uploadModels.map((m) => m.deleteMany({ _id: { $in: objectIds }, userId })),
    );
  }
}

export async function permanentlyDeleteUnit(
  userId: mongoose.Types.ObjectId,
  unitId: mongoose.Types.ObjectId,
): Promise<void> {
  const topics = await Topic.find({ unitId, userId }).select('_id').lean();
  await permanentlyDeleteTopics(
    userId,
    topics.map((t) => t._id),
  );
  await Unit.deleteOne({ _id: unitId, userId });
}

export async function permanentlyDeleteSubject(
  userId: mongoose.Types.ObjectId,
  subjectId: mongoose.Types.ObjectId,
): Promise<void> {
  const topics = await Topic.find({ subjectId, userId }).select('_id').lean();
  await permanentlyDeleteTopics(
    userId,
    topics.map((t) => t._id),
  );
  await Unit.deleteMany({ subjectId, userId });
  await Subject.deleteOne({ _id: subjectId, userId });
}
