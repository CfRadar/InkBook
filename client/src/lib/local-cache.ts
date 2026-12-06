const PREFIX = 'inkbook:';

export function cloneSnapshot<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      // Immer Proxy drafts cannot be structuredClone'd directly
    }
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

export function getLocalJson<T>(key: string): T | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${key}`);
    if (!raw) return undefined;
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

export function setLocalJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors for small metadata keys
  }
}

interface StoredTopicEntry<T> {
  value: T;
  fetchedAt: number;
}

const registeredCaches: Array<{ clearMemory: () => void }> = [];

export function clearAllLocalCache(): void {
  for (const cache of registeredCaches) {
    cache.clearMemory();
  }
  if (typeof window === 'undefined') return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(PREFIX)) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}

export class PersistentTopicCache<T> {
  private readonly memory = new Map<string, StoredTopicEntry<T>>();
  private readonly namespace: string;
  private readonly maxPersisted: number;

  constructor(namespace: string, maxPersisted = 35) {
    this.namespace = namespace;
    this.maxPersisted = maxPersisted;
    registeredCaches.push({ clearMemory: () => this.memory.clear() });
  }

  private itemKey(topicId: string): string {
    return `${PREFIX}${this.namespace}:${topicId}`;
  }

  private lruKey(): string {
    return `${PREFIX}${this.namespace}:__lru`;
  }

  private touchLru(topicId: string): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(this.lruKey());
      const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
      const next = [topicId, ...list.filter((id) => id !== topicId)];
      while (next.length > this.maxPersisted) {
        const evicted = next.pop();
        if (evicted) window.localStorage.removeItem(this.itemKey(evicted));
      }
      window.localStorage.setItem(this.lruKey(), JSON.stringify(next));
    } catch {
      // Ignore LRU errors
    }
  }

  private evictOldestHalf(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(this.lruKey());
      const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
      const keepCount = Math.floor(list.length / 2);
      const evicted = list.splice(keepCount);
      for (const id of evicted) {
        window.localStorage.removeItem(this.itemKey(id));
      }
      window.localStorage.setItem(this.lruKey(), JSON.stringify(list));
    } catch {
      // Ignore
    }
  }

  get(topicId: string): StoredTopicEntry<T> | undefined {
    const inMem = this.memory.get(topicId);
    if (inMem) return inMem;
    if (typeof window === 'undefined') return undefined;
    try {
      const raw = window.localStorage.getItem(this.itemKey(topicId));
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as StoredTopicEntry<T>;
      this.memory.set(topicId, parsed);
      return parsed;
    } catch {
      return undefined;
    }
  }

  set(topicId: string, value: T, fetchedAt = Date.now()): void {
    const entry: StoredTopicEntry<T> = {
      value: cloneSnapshot(value),
      fetchedAt,
    };
    this.memory.set(topicId, entry);
    if (typeof window === 'undefined') return;
    const serialized = JSON.stringify(entry);
    try {
      window.localStorage.setItem(this.itemKey(topicId), serialized);
      this.touchLru(topicId);
    } catch {
      // Quota exceeded: evict oldest half and retry once
      this.evictOldestHalf();
      try {
        window.localStorage.setItem(this.itemKey(topicId), serialized);
        this.touchLru(topicId);
      } catch {
        // Still too large for localStorage; keep in memory
      }
    }
  }

  isFresh(topicId: string, ttlMs = 60_000): boolean {
    const entry = this.get(topicId);
    if (!entry) return false;
    return Date.now() - entry.fetchedAt < ttlMs;
  }

  delete(topicId: string): void {
    this.memory.delete(topicId);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(this.itemKey(topicId));
    } catch {
      // Ignore
    }
  }
}
