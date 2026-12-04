import mongoose from 'mongoose';
import { env } from './env.js';

interface PoolEntry {
  label: string;
  conn: mongoose.Connection;
  cachedMB: number;
  lastChecked: number;
}

let extraConns: PoolEntry[] | null = null;
const primaryStatsCache = { cachedMB: 0, lastChecked: 0 };
const STATS_TTL_MS = 60_000;

function ensureExtraConns(): PoolEntry[] {
  if (env.NODE_ENV === 'test') return [];
  if (extraConns) return extraConns;

  extraConns = [];
  if (env.MONGODB_URI_2) {
    extraConns.push({
      label: 'db2',
      conn: mongoose.createConnection(env.MONGODB_URI_2),
      cachedMB: 0,
      lastChecked: 0,
    });
  }
  if (env.MONGODB_URI_3) {
    extraConns.push({
      label: 'db3',
      conn: mongoose.createConnection(env.MONGODB_URI_3),
      cachedMB: 0,
      lastChecked: 0,
    });
  }
  return extraConns;
}

export function getPoolConnections(): mongoose.Connection[] {
  return [mongoose.connection, ...ensureExtraConns().map((e) => e.conn)];
}

async function getUsedMB(conn: mongoose.Connection, cache: { cachedMB: number; lastChecked: number }): Promise<number> {
  const now = Date.now();
  if (now - cache.lastChecked < STATS_TTL_MS) {
    return cache.cachedMB;
  }
  try {
    if (conn.readyState === 1 && conn.db) {
      const stats = await conn.db.stats();
      const bytes = Number(stats.dataSize ?? 0) + Number(stats.indexSize ?? 0);
      cache.cachedMB = Math.round((bytes / (1024 * 1024)) * 100) / 100;
      cache.lastChecked = now;
    }
  } catch {
    // Keep last cached value on transient stats error
  }
  return cache.cachedMB;
}

/**
 * Waterfall selector: uses DB #1 until it reaches DB_MAX_MB,
 * then spills over to DB #2, then DB #3.
 */
export async function getActiveWriteConnection(): Promise<mongoose.Connection> {
  if (env.NODE_ENV === 'test') return mongoose.connection;

  const primaryMB = await getUsedMB(mongoose.connection, primaryStatsCache);
  if (primaryMB < env.DB_MAX_MB || ensureExtraConns().length === 0) {
    return mongoose.connection;
  }

  const extras = ensureExtraConns();
  for (let i = 0; i < extras.length; i++) {
    const entry = extras[i]!;
    if (entry.conn.readyState !== 1) continue;
    const mb = await getUsedMB(entry.conn, entry);
    if (mb < env.DB_MAX_MB || i === extras.length - 1) {
      return entry.conn;
    }
  }

  return mongoose.connection;
}

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI);
  console.log('Connected to MongoDB (Primary #1)');

  const extras = ensureExtraConns();
  for (const entry of extras) {
    await entry.conn.asPromise();
    console.log(`Connected to MongoDB (${entry.label})`);
  }
}

export async function getDbHealth() {
  const extras = ensureExtraConns();
  const primaryMB = await getUsedMB(mongoose.connection, primaryStatsCache);
  const pool = [
    {
      name: 'primary',
      status: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      usedMB: primaryMB,
      maxMB: env.DB_MAX_MB,
    },
    ...(await Promise.all(
      extras.map(async (e) => ({
        name: e.label,
        status: e.conn.readyState === 1 ? 'connected' : 'disconnected',
        usedMB: await getUsedMB(e.conn, e),
        maxMB: env.DB_MAX_MB,
      })),
    )),
  ];
  return pool;
}
