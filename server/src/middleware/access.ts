import mongoose from 'mongoose';
import { Topic, type TopicDoc } from '../models/topic.js';
import { Share } from '../models/share.js';
import { AppError } from '../lib/errors.js';

export async function assertCanWrite(
  userId: mongoose.Types.ObjectId,
  topicId: mongoose.Types.ObjectId,
): Promise<TopicDoc> {
  const topic = await Topic.findOne({ _id: topicId, deletedAt: null });
  if (!topic) {
    throw new AppError(404, 'NOT_FOUND', 'Topic not found');
  }
  if (!topic.userId.equals(userId)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have write access to this topic');
  }
  return topic;
}

export async function assertCanRead(
  userId: mongoose.Types.ObjectId,
  topicId: mongoose.Types.ObjectId,
): Promise<{ topic: TopicDoc; readOnly: boolean }> {
  const topic = await Topic.findOne({ _id: topicId, deletedAt: null });
  if (!topic) {
    throw new AppError(404, 'NOT_FOUND', 'Topic not found');
  }
  if (topic.userId.equals(userId)) {
    return { topic, readOnly: false };
  }

  const share = await Share.findOne({
    ownerId: topic.userId,
    sharedWithId: userId,
    $or: [
      { scopeType: 'ALL' },
      { scopeType: 'SUBJECT', scopeId: topic.subjectId },
      { scopeType: 'UNIT', scopeId: topic.unitId },
      { scopeType: 'TOPIC', scopeId: topic._id },
    ],
  }).lean();

  if (!share) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this topic');
  }

  return { topic, readOnly: true };
}
