import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { getActiveWriteConnection, getPoolConnections } from '../lib/db.js';

export interface UploadDoc extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  filename: string;
  mime: string;
  size: number;
  data: Buffer;
  createdAt: Date;
  updatedAt: Date;
}

const uploadSchema = new Schema<UploadDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true },
);

uploadSchema.index({ userId: 1 });

export function getUploadModel(conn: mongoose.Connection = mongoose.connection): Model<UploadDoc> {
  return (
    (conn.models.Upload as Model<UploadDoc> | undefined) ??
    conn.model<UploadDoc>('Upload', uploadSchema)
  );
}

export function getAllUploadModels(): Model<UploadDoc>[] {
  return getPoolConnections().map((c) => getUploadModel(c));
}

export async function getWriteUploadModel(): Promise<Model<UploadDoc>> {
  return getUploadModel(await getActiveWriteConnection());
}

export async function findUploadAcrossPool(uploadId: mongoose.Types.ObjectId) {
  for (const model of getAllUploadModels()) {
    const doc = await model.findById(uploadId).select('+data').lean();
    if (doc) return { model, doc };
  }
  return null;
}
