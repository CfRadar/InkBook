import mongoose from 'mongoose';
import { AppError } from './errors.js';

export function parseObjectId(
  id: string | string[] | undefined,
  label = 'ID',
): mongoose.Types.ObjectId {
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'INVALID_ID', `Invalid ${label}`);
  }
  return new mongoose.Types.ObjectId(id);
}
