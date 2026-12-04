import mongoose, { Schema, type Document } from 'mongoose';

export type TopicType = 'NOTES' | 'PYQ';

export interface TopicDoc extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  unitId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  name: string;
  type: TopicType;
  color: string;
  order: number;
  pinned: boolean;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const topicSchema = new Schema<TopicDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'Unit', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    type: { type: String, enum: ['NOTES', 'PYQ'], default: 'NOTES' },
    color: { type: String, default: '#fff3b0' },
    order: { type: Number, default: 0 },
    pinned: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

topicSchema.index({ unitId: 1, order: 1 });
topicSchema.index({ userId: 1 });
topicSchema.index({ name: 'text' });

export const Topic = mongoose.model<TopicDoc>('Topic', topicSchema);
