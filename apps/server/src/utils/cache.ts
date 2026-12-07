/**
 * A small in-process TTL cache for public content (courses, lessons, exams). Values are
 * shared by every request, so only cache data that is the same for every user. Admin
 * content writes call `invalidate` so edits show up at once; the TTL bounds staleness
 * when the API runs on more than one instance.
 */
export class TtlCache {
  private readonly entries = new Map<string, { expiresAt: number; value: Promise<unknown> }>();

  constructor(private readonly ttlMs: number) {}

  /** The cached value for `key`, loading it once on a miss. Failed loads are not cached. */
  get<T>(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
    const entry = this.entries.get(key);
    if (entry && entry.expiresAt > now) return entry.value as Promise<T>;
    const value = load();
    this.entries.set(key, { expiresAt: now + this.ttlMs, value });
    value.catch(() => {
      if (this.entries.get(key)?.value === value) this.entries.delete(key);
    });
    return value;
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
