import mongoose, { Schema, type Document } from 'mongoose';

export interface SubjectDoc extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  color: string;
  order: number;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<SubjectDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    color: { type: String, default: '#d6e6fa' },
    order: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

subjectSchema.index({ userId: 1, order: 1 });
subjectSchema.index({ name: 'text' });

export const Subject = mongoose.model<SubjectDoc>('Subject', subjectSchema);
