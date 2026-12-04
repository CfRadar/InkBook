import mongoose, { Schema, type Document } from 'mongoose';

export interface UnitDoc extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  name: string;
  color: string;
  order: number;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const unitSchema = new Schema<UnitDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    color: { type: String, default: '#d4efd2' },
    order: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

unitSchema.index({ subjectId: 1, order: 1 });
unitSchema.index({ userId: 1 });
unitSchema.index({ name: 'text' });

export const Unit = mongoose.model<UnitDoc>('Unit', unitSchema);
