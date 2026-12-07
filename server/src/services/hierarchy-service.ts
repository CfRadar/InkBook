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
  const scanJson = (doc: unknown) => {
    if (!doc) return;
    const raw = JSON.stringify(doc);
    for (const m of raw.matchAll(/\/api\/uploads\/([a-f0-9]{24})/gi)) {
      if (m[1]) uploadIds.add(m[1]);
    }
  };
  for (const p of pageLists.flat()) scanJson(p.content);
  for (const q of qaLists.flat()) scanJson(q.content);

  await Promise.all([
    ...pageModels.map((m) => m.deleteMany({ topicId: { $in: topicIds }, userId })),
    ...qaModels.map((m) => m.deleteMany({ topicId: { $in: topicIds }, userId })),
    Topic.deleteMany({ _id: { $in: topicIds }, userId }),
  ]);

  if (uploadIds.size > 0) {
    // Keep uploads still referenced by any remaining (e.g. duplicated) topic
    const [remainingPages, remainingQAs] = await Promise.all([
      Promise.all(pageModels.map((m) => m.find({ userId }).select('content').lean())),
      Promise.all(qaModels.map((m) => m.find({ userId }).select('content').lean())),
    ]);
    const stillReferenced = new Set<string>();
    const collectRemaining = (doc: unknown) => {
      if (!doc) return;
      const raw = JSON.stringify(doc);
      for (const m of raw.matchAll(/\/api\/uploads\/([a-f0-9]{24})/gi)) {
        if (m[1]) stillReferenced.add(m[1]);
      }
    };
    for (const p of remainingPages.flat()) collectRemaining(p.content);
    for (const q of remainingQAs.flat()) collectRemaining(q.content);

    const toDelete = Array.from(uploadIds)
      .filter((id) => !stillReferenced.has(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    if (toDelete.length > 0) {
      await Promise.all(
        uploadModels.map((m) => m.deleteMany({ _id: { $in: toDelete }, userId })),
      );
    }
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
