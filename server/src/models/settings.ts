import mongoose, { Schema, type Document } from 'mongoose';

export interface SettingsDoc extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  defaultInk: 'black' | 'blue' | 'red' | 'green';
  paper: 'ruled' | 'grid' | 'dotted' | 'plain';
  theme: 'day' | 'night';
  fontFamily: 'Kalam' | 'Patrick Hand' | 'Caveat';
  sidebarWidths: { left: number; right: number };
  lastTopicId?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const settingsSchema = new Schema<SettingsDoc>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    defaultInk: {
      type: String,
      enum: ['black', 'blue', 'red', 'green'],
      default: 'black',
    },
    paper: {
      type: String,
      enum: ['ruled', 'grid', 'dotted', 'plain'],
      default: 'plain',
    },
    theme: {
      type: String,
      enum: ['day', 'night'],
      default: 'day',
    },
    fontFamily: {
      type: String,
      enum: ['Kalam', 'Patrick Hand', 'Caveat'],
      default: 'Kalam',
    },
    sidebarWidths: {
      type: Schema.Types.Mixed,
      default: { left: 290, right: 340 },
    },
    lastTopicId: {
      type: Schema.Types.ObjectId,
      ref: 'Topic',
      default: null,
    },
  },
  { timestamps: true },
);

export const Settings = mongoose.model<SettingsDoc>('Settings', settingsSchema);
