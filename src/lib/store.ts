/**
 * Durable storage for teacher data and shared rate limits. SERVER ONLY.
 *
 * Uses Upstash Redis over its REST API when the Vercel Marketplace integration is connected
 * (it sets UPSTASH_REDIS_REST_URL/TOKEN, or KV_REST_API_URL/TOKEN). Without it, or if Redis fails,
 * it falls back to this server instance's memory: everything still works, but data is lost on each deploy
 * and limits are counted per instance (the old behaviour).
 */

import { createClient } from "redis";

/** An env var by exact name, or with the custom prefix Vercel lets you add when connecting a store (e.g. BOARDBRAIN_REDIS_URL). */
const env = (suffix: string) => process.env[suffix] || Object.entries(process.env).find(([k, v]) => v && k.endsWith(`_${suffix}`))?.[1] || "";
const url = () => (env("UPSTASH_REDIS_REST_URL") || env("KV_REST_API_URL")).replace(/\/+$/, "");
const token = () => env("UPSTASH_REDIS_REST_TOKEN") || env("KV_REST_API_TOKEN");
/** Vercel's Redis (Redis Cloud) and other providers give one connection string instead of a REST API. */
const redisUrl = () => [env("REDIS_URL"), env("KV_URL")].find((u) => /^rediss?:\/\//.test(u)) || "";
const PREFIX = "bb:";

const mode = (): "rest" | "tcp" | "memory" => (url() && token() ? "rest" : redisUrl() ? "tcp" : "memory");
export const storeKind = (): "redis" | "memory" => (mode() === "memory" ? "memory" : "redis");

let client: ReturnType<typeof createClient> | null = null;
let connecting: Promise<unknown> | null = null;
async function tcpClient() {
  if (!client) {
    client = createClient({ url: redisUrl(), socket: { connectTimeout: 4000, reconnectStrategy: (n) => (n > 3 ? false : 200) } });
    client.on("error", () => {}); // reported by the failing command instead
    connecting = client.connect();
  }
  await connecting;
  return client;
}

/** Close the Redis connection (tests; a server just lets it live). */
export async function closeStore() {
  const c = client;
  client = null;
  if (c?.isOpen) await c.quit().catch(() => c.disconnect().catch(() => {}));
}

async function redis(cmds: (string | number)[][]): Promise<any[]> {
  if (mode() === "tcp") {
    try {
      const c = await tcpClient();
      // node-redis pipelines commands sent together in one round trip
      return await Promise.all(cmds.map((cmd) => c.sendCommand(cmd.map(String))));
    } catch (e) {
      client = null; // reconnect on the next request
      throw e;
    }
  }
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

/** "memory", "redis" (a real round trip worked) or "redis-error: …" — shown by GET student/ai-status. */
export async function storeHealth(): Promise<string> {
  if (storeKind() === "memory") return "memory";
  try {
    await redis([["INCR", `${PREFIX}health`], ["EXPIRE", `${PREFIX}health`, 3600]]);
    return "redis";
  } catch (e) {
    return `redis-error: ${String((e as Error)?.message || e).slice(0, 80)}`;
  }
}

// ---------- Rate limits (fixed one-minute windows) ----------
const memHits = new Map<string, { n: number; until: number }>();

/** Count one more request for each key in the current minute; returns the new counts. */
export async function countHits(keys: string[], windowSec = 60): Promise<number[]> {
  const bucket = Math.floor(Date.now() / (windowSec * 1000));
  const full = keys.map((k) => `${PREFIX}rl:${k}:${windowSec === 60 ? "" : windowSec + "s:"}${bucket}`);
  if (storeKind() === "redis") {
    try {
      const res = await redis(full.flatMap((k) => [["INCR", k], ["EXPIRE", k, windowSec * 2]]));
      return full.map((_, i) => Number(res[i * 2]));
    } catch (e) {
      fallback(e);
    }
  }
  const now = Date.now();
  if (memHits.size > 20000) memHits.clear();
  return full.map((k) => {
    const cur = memHits.get(k);
    const next = cur && cur.until > now ? { n: cur.n + 1, until: cur.until } : { n: 1, until: now + windowSec * 2000 };
    memHits.set(k, next);
    return next.n;
  });
}
