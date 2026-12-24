/** Past this many entries, adding one first drops those that are too old to show. */
const MAX_ENTRIES = 200;

/**
 * A small in-process TTL cache for public content (courses, lessons, exams). Values are
 * shared by every request, so only cache data that is the same for every user. Admin
 * content writes call `invalidate` so edits show up at once; the TTL bounds staleness
 * when the API runs on more than one instance.
 *
 * With `staleMs`, a value that expired less than that long ago is still answered at once
 * while a fresh one loads for the next request, so nobody waits for a slow query twice.
 */
export class TtlCache {
  private readonly entries = new Map<string, { expiresAt: number; value: Promise<unknown> }>();
  private readonly refreshing = new Set<string>();

  constructor(
    private readonly ttlMs: number,
    private readonly staleMs = 0,
  ) {}

  /** The cached value for `key`, loading it once on a miss. Failed loads are not cached. */
  get<T>(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
    const entry = this.entries.get(key);
    if (entry && entry.expiresAt > now) return entry.value as Promise<T>;
    if (entry && entry.expiresAt + this.staleMs > now) {
      this.refresh(key, entry, load, now);
      return entry.value as Promise<T>;
    }
    const value = load();
    if (this.entries.size >= MAX_ENTRIES) this.prune(now);
    this.entries.set(key, { expiresAt: now + this.ttlMs, value });
    value.catch(() => {
      if (this.entries.get(key)?.value === value) this.entries.delete(key);
    });
    return value;
  }

  /** Forgets entries too old to show (keys that name a day or an hour never come back). */
  private prune(now: number): void {
    for (const [key, entry] of this.entries)
      if (entry.expiresAt + this.staleMs <= now) this.entries.delete(key);
  }

  /** Replaces an expired entry in the background; a failed load keeps the old value. */
  private refresh(
    key: string,
    stale: { value: Promise<unknown> },
    load: () => Promise<unknown>,
    now: number,
  ): void {
    if (this.refreshing.has(key)) return;
    this.refreshing.add(key);
    load()
      .then((value) => {
        // Invalidated meanwhile: what was read may already be out of date.
        if (this.entries.get(key) !== stale) return;
        this.entries.set(key, { expiresAt: now + this.ttlMs, value: Promise.resolve(value) });
      })
      .catch(() => undefined)
      .finally(() => {
        this.refreshing.delete(key);
      });
  }

  /** Drops every entry, or those whose key starts with `prefix`. */
  invalidate(prefix?: string): void {
    if (prefix === undefined) {
      this.entries.clear();
      return;
    }
    for (const key of this.entries.keys()) if (key.startsWith(prefix)) this.entries.delete(key);
  }
}

/** Public academy and exam content. */
export const contentCache = new TtlCache(5 * 60_000);
