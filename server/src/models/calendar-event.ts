import mongoose, { Schema, type Document } from 'mongoose';

export interface CalendarEventDoc extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  title: string;
  time?: string;
  color: string;
  done: boolean;
  topicId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const calendarEventSchema = new Schema<CalendarEventDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    time: { type: String, trim: true, maxlength: 20 },
    color: { type: String, default: '#d6e6fa' },
    done: { type: Boolean, default: false },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: false },
  },
  { timestamps: true },
);

calendarEventSchema.index({ userId: 1, date: 1 });

export const CalendarEvent = mongoose.model<CalendarEventDoc>(
  'CalendarEvent',
  calendarEventSchema,
);
