/**
 * Durable storage for teacher data and shared rate limits. SERVER ONLY.
 *
 * Uses Upstash Redis over its REST API when the Vercel Marketplace integration is connected
 * (it sets UPSTASH_REDIS_REST_URL/TOKEN, or KV_REST_API_URL/TOKEN). Without it, or if Redis fails,
 * it falls back to this server instance's memory: everything still works, but data is lost on each deploy
 * and limits are counted per instance (the old behaviour).
 */

const url = () => (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").replace(/\/+$/, "");
const token = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const PREFIX = "bb:";

export const storeKind = (): "redis" | "memory" => (url() && token() ? "redis" : "memory");

async function redis(cmds: (string | number)[][]): Promise<any[]> {
  const res = await fetch(`${url()}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`REDIS_HTTP_${res.status}`);
  const out: { result?: any; error?: string }[] = await res.json();
  return out.map((r) => {
    if (r.error) throw new Error(`REDIS_${r.error}`);
    return r.result;
  });
}

let warned = false;
const fallback = (e: unknown) => {
  if (!warned) console.log(`[store] Redis unavailable, using memory: ${String((e as Error)?.message || e).slice(0, 80)}`);
  warned = true;
};

// ---------- Collections (a Redis hash per collection: id -> JSON) ----------
const memCollections = new Map<string, Map<string, string>>();
const memCol = (c: string) => {
  let m = memCollections.get(c);
  if (!m) memCollections.set(c, (m = new Map()));
  return m;
};

/** Every item in a collection (unordered). */
export async function listItems<T>(collection: string): Promise<T[]> {
  if (storeKind() === "redis") {
    try {
      const [flat] = await redis([["HGETALL", PREFIX + collection]]);
      const items: T[] = [];
      for (let i = 1; i < (flat || []).length; i += 2) items.push(JSON.parse(flat[i]));
      return items;
    } catch (e) {
      fallback(e);
    }
  }
  return Array.from(memCol(collection).values()).map((v) => JSON.parse(v) as T);
}

export async function getItem<T>(collection: string, id: string): Promise<T | null> {
  if (storeKind() === "redis") {
    try {
      const [v] = await redis([["HGET", PREFIX + collection, id]]);
      return v ? (JSON.parse(v) as T) : null;
    } catch (e) {
      fallback(e);
    }
  }
  const v = memCol(collection).get(id);
  return v ? (JSON.parse(v) as T) : null;
}

/** Add or replace one item. */
export async function putItem(collection: string, id: string, value: unknown): Promise<void> {
  const json = JSON.stringify(value);
  if (storeKind() === "redis") {
    try {
      await redis([["HSET", PREFIX + collection, id, json]]);
      return;
    } catch (e) {
      fallback(e);
    }
  }
  memCol(collection).set(id, json);
}

// ---------- Rate limits (fixed one-minute windows) ----------
const memHits = new Map<string, { n: number; until: number }>();

/** Count one more request for each key in the current minute; returns the new counts. */
export async function countHits(keys: string[]): Promise<number[]> {
  const minute = Math.floor(Date.now() / 60000);
  const full = keys.map((k) => `${PREFIX}rl:${k}:${minute}`);
  if (storeKind() === "redis") {
    try {
      const res = await redis(full.flatMap((k) => [["INCR", k], ["EXPIRE", k, 120]]));
      return full.map((_, i) => Number(res[i * 2]));
    } catch (e) {
      fallback(e);
    }
  }
  const now = Date.now();
  if (memHits.size > 20000) memHits.clear();
  return full.map((k) => {
    const cur = memHits.get(k);
    const next = cur && cur.until > now ? { n: cur.n + 1, until: cur.until } : { n: 1, until: now + 120000 };
    memHits.set(k, next);
    return next.n;
  });
}
