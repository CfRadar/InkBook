import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { getActiveWriteConnection, getPoolConnections } from '../lib/db.js';

export interface QAModelDoc extends Document {
  _id: mongoose.Types.ObjectId;
  topicId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  content: Record<string, unknown>;
  version: number;
  searchText: string;
  createdAt: Date;
  updatedAt: Date;
}

const qaSchema = new Schema<QAModelDoc>(
  {
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: Schema.Types.Mixed, required: true },
    version: { type: Number, default: 1 },
    searchText: { type: String, default: '' },
  },
  { timestamps: true },
);

qaSchema.index({ userId: 1 });
qaSchema.index({ searchText: 'text' });

export function getQAModel(conn: mongoose.Connection = mongoose.connection): Model<QAModelDoc> {
  return (conn.models.QA as Model<QAModelDoc> | undefined) ?? conn.model<QAModelDoc>('QA', qaSchema);
}

export function getAllQAModels(): Model<QAModelDoc>[] {
  return getPoolConnections().map((c) => getQAModel(c));
}

export async function getWriteQAModel(): Promise<Model<QAModelDoc>> {
  return getQAModel(await getActiveWriteConnection());
}

export async function findQAAcrossPool(topicId: mongoose.Types.ObjectId) {
  for (const model of getAllQAModels()) {
    const doc = await model.findOne({ topicId }).lean();
    if (doc) return { model, doc };
  }
  return null;
}
