import mongoose, { Schema, type Document } from 'mongoose';

export type ShareScopeType = 'ALL' | 'SUBJECT' | 'UNIT' | 'TOPIC';

export interface ShareDoc extends Document {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  sharedWithId: mongoose.Types.ObjectId;
  scopeType: ShareScopeType;
  scopeId?: mongoose.Types.ObjectId | null;
  hidden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const shareSchema = new Schema<ShareDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sharedWithId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    scopeType: {
      type: String,
      enum: ['ALL', 'SUBJECT', 'UNIT', 'TOPIC'],
      required: true,
    },
    scopeId: { type: Schema.Types.ObjectId, default: null },
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true },
);

shareSchema.index({ sharedWithId: 1 });
shareSchema.index({ ownerId: 1, sharedWithId: 1, scopeType: 1, scopeId: 1 }, { unique: true });

export const Share = mongoose.model<ShareDoc>('Share', shareSchema);
