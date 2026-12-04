import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { getActiveWriteConnection, getPoolConnections } from '../lib/db.js';

export interface PageModelDoc extends Document {
  _id: mongoose.Types.ObjectId;
  topicId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  content: Record<string, unknown>;
  version: number;
  searchText: string;
  createdAt: Date;
  updatedAt: Date;
}

const pageSchema = new Schema<PageModelDoc>(
  {
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: Schema.Types.Mixed, required: true },
    version: { type: Number, default: 1 },
    searchText: { type: String, default: '' },
  },
  { timestamps: true },
);

pageSchema.index({ userId: 1 });
pageSchema.index({ searchText: 'text' });

export function getPageModel(conn: mongoose.Connection = mongoose.connection): Model<PageModelDoc> {
  return (conn.models.Page as Model<PageModelDoc> | undefined) ?? conn.model<PageModelDoc>('Page', pageSchema);
}

export function getAllPageModels(): Model<PageModelDoc>[] {
  return getPoolConnections().map((c) => getPageModel(c));
}

export async function getWritePageModel(): Promise<Model<PageModelDoc>> {
  return getPageModel(await getActiveWriteConnection());
}

export async function findPageAcrossPool(topicId: mongoose.Types.ObjectId) {
  for (const model of getAllPageModels()) {
    const doc = await model.findOne({ topicId }).lean();
    if (doc) return { model, doc };
  }
  return null;
}
