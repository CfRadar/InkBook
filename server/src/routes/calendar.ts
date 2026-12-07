import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { CalendarEvent } from '../models/calendar-event.js';
import { parseObjectId } from '../lib/object-id.js';
import { AppError } from '../lib/errors.js';

export const calendarRouter = Router();
calendarRouter.use(requireAuth);

const createSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  title: z.string().trim().min(1, 'Title is required').max(200),
  time: z.string().trim().max(20).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  topicId: z.string().optional(),
});

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  time: z.string().trim().max(20).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  done: z.boolean().optional(),
});

calendarRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const events = await CalendarEvent.find({ userId }).sort({ date: 1, time: 1 }).lean();
    res.json({
      events: events.map((e) => ({
        id: e._id.toString(),
        date: e.date,
        title: e.title,
        time: e.time ?? '',
        color: e.color,
        done: e.done,
        topicId: e.topicId ? e.topicId.toString() : undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

calendarRouter.post('/', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const data = createSchema.parse(req.body);
    const created = await CalendarEvent.create({
      userId,
      date: data.date,
      title: data.title,
      time: data.time || undefined,
      color: data.color ?? '#d6e6fa',
      done: false,
      topicId: data.topicId ? parseObjectId(data.topicId, 'topicId') : undefined,
    });
    res.status(201).json({
      event: {
        id: created._id.toString(),
        date: created.date,
        title: created.title,
        time: created.time ?? '',
        color: created.color,
        done: created.done,
        topicId: created.topicId ? created.topicId.toString() : undefined,
      },
    });
  } catch (err) {
    next(err);
  }
});

calendarRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const id = parseObjectId(req.params.id, 'eventId');
    const data = patchSchema.parse(req.body);
    const updated = await CalendarEvent.findOneAndUpdate(
      { _id: id, userId },
      { $set: data },
      { new: true },
    ).lean();
    if (!updated) throw new AppError(404, 'NOT_FOUND', 'Event not found');
    res.json({
      event: {
        id: updated._id.toString(),
        date: updated.date,
        title: updated.title,
        time: updated.time ?? '',
        color: updated.color,
        done: updated.done,
      },
    });
  } catch (err) {
    next(err);
  }
});

calendarRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const userId = req.userId!;
    const id = parseObjectId(req.params.id, 'eventId');
    const del = await CalendarEvent.deleteOne({ _id: id, userId });
    if (del.deletedCount === 0) throw new AppError(404, 'NOT_FOUND', 'Event not found');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
