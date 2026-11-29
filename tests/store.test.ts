/**
 * lib/store.ts in both modes: memory (no Redis configured) and Redis, against a small fake of
 * Upstash's REST /pipeline endpoint, so the Redis code path is tested without a real account.
 * Run: npm test
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";

// ---- fake Upstash: HSET / HGET / HGETALL / INCR / EXPIRE over POST /pipeline ----
const hashes = new Map<string, Map<string, string>>();
const counters = new Map<string, number>();
let calls = 0;
const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    calls++;
    if (req.url !== "/pipeline" || req.headers.authorization !== "Bearer test-token") {
      res.writeHead(401).end();
      return;
    }
    const out = (JSON.parse(body) as string[][]).map(([cmd, key, ...args]) => {
      const h = hashes.get(key) || new Map<string, string>();
      hashes.set(key, h);
      switch (cmd) {
        case "HSET": h.set(args[0], args[1]); return { result: 1 };
        case "HGET": return { result: h.get(args[0]) ?? null };
        case "HGETALL": return { result: Array.from(h.entries()).flat() };
        case "INCR": counters.set(key, (counters.get(key) || 0) + 1); return { result: counters.get(key) };
        case "EXPIRE": return { result: 1 };
        default: return { error: `unknown ${cmd}` };
      }
    });
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(out));
  });
});
const loaded: { closeStore: () => Promise<void> }[] = [];
after(async () => {
  for (const m of loaded) await m.closeStore();
  server.close();
});

const fresh = async () => {
  // a fresh copy of the module, so its memory fallback starts empty
  const path = require.resolve("../src/lib/store");
  delete require.cache[path];
  const m = await import(`../src/lib/store?${Date.now()}`).catch(() => require("../src/lib/store"));
  loaded.push(m);
  return m;
};

test("memory mode: items and limits work without Redis", async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  const store = await fresh();
  assert.equal(store.storeKind(), "memory");
  await store.putItem("gold-notes", "1", { id: 1, topic: "Optics" });
  assert.deepEqual(await store.listItems("gold-notes"), [{ id: 1, topic: "Optics" }]);
  assert.deepEqual(await store.countHits(["guru:dev1"]), [1]);
  assert.deepEqual(await store.countHits(["guru:dev1", "guru:dev2"]), [2, 1]);
});

test("Redis mode: data goes to Redis and survives a fresh server instance", async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  process.env.UPSTASH_REDIS_REST_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  const a = await fresh();
  assert.equal(a.storeKind(), "redis");
  await a.putItem("doubts", "D1", { id: "D1", status: "pending" });
  await a.putItem("doubts", "D1", { id: "D1", status: "answered" }); // a reply replaces the doubt
  await a.putItem("doubts", "D2", { id: "D2", status: "pending" });
  assert.ok(hashes.get("bb:doubts")?.size === 2, "stored under bb:doubts in Redis");

  const b = await fresh(); // like a new Vercel instance after a deploy: empty memory, same Redis
  const list = (await b.listItems("doubts")) as { id: string; status: string }[];
  assert.deepEqual(list.map((d) => `${d.id}:${d.status}`).sort(), ["D1:answered", "D2:pending"]);
  assert.deepEqual(await b.getItem("doubts", "D2"), { id: "D2", status: "pending" });

  // limits are shared: two instances count together
  assert.deepEqual(await a.countHits(["guru:x"]), [1]);
  assert.deepEqual(await b.countHits(["guru:x"]), [2]);
});

test("Redis by connection string (Vercel Redis / REDIS_URL): data survives a fresh instance", async () => {
  // a minimal RESP server: enough of Redis's wire protocol for HSET/HGET/HGETALL/INCR/EXPIRE
  const net = await import("node:net");
  const h = new Map<string, Map<string, string>>(), n = new Map<string, number>();
  const bulk = (s: string | null) => (s === null ? "$-1\r\n" : `$${Buffer.byteLength(s)}\r\n${s}\r\n`);
  const tcp = net.createServer((sock) => {
    let buf = "";
    sock.on("data", (d) => {
      buf += d.toString();
      for (;;) {
        // parse one *N\r\n($len\r\narg\r\n)xN command
        const m = buf.match(/^\*(\d+)\r\n/);
        if (!m) return;
        let pos = m[0].length;
        const args: string[] = [];
        for (let i = 0; i < Number(m[1]); i++) {
          const l = buf.slice(pos).match(/^\$(\d+)\r\n/);
          if (!l) return;
          const start = pos + l[0].length, len = Number(l[1]);
          if (Buffer.byteLength(buf.slice(start)) < len + 2) return;
          args.push(buf.substr(start, len));
          pos = start + len + 2;
        }
        buf = buf.slice(pos);
        const [cmd, key, ...a] = args;
        const hash = h.get(key) || new Map<string, string>();
        h.set(key, hash);
        const c = cmd.toUpperCase();
        if (c === "HSET") { hash.set(a[0], a[1]); sock.write(":1\r\n"); }
        else if (c === "HGET") sock.write(bulk(hash.get(a[0]) ?? null));
        else if (c === "HGETALL") { const flat = Array.from(hash.entries()).flat(); sock.write(`*${flat.length}\r\n` + flat.map(bulk).join("")); }
        else if (c === "INCR") { n.set(key, (n.get(key) || 0) + 1); sock.write(`:${n.get(key)}\r\n`); }
        else sock.write("+OK\r\n"); // EXPIRE, HELLO, CLIENT SETINFO …
      }
    });
  });
  await new Promise<void>((r) => tcp.listen(0, "127.0.0.1", () => r()));
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.REDIS_URL = `redis://127.0.0.1:${(tcp.address() as AddressInfo).port}`;
  try {
    const a = await fresh();
    assert.equal(a.storeKind(), "redis");
    assert.equal(await a.storeHealth(), "redis");
    await a.putItem("gold-notes", "7", { id: 7, topic: "Lenses" });
    const b = await fresh();
    assert.deepEqual(await b.listItems("gold-notes"), [{ id: 7, topic: "Lenses" }]);
    assert.deepEqual(await a.countHits(["t:x"]), [1]);
    assert.deepEqual(await b.countHits(["t:x"]), [2]);
  } finally {
    delete process.env.REDIS_URL;
    tcp.close();
  }
});

test("health check reports a broken connection string instead of hiding it", async () => {
  process.env.REDIS_URL = "redis://127.0.0.1:1"; // nothing listens there
  try {
    const d = await fresh();
    assert.match(await d.storeHealth(), /^redis-error/);
    await d.putItem("doubts", "x", { id: "x" }); // and requests still work, from memory
    assert.deepEqual(await d.listItems("doubts"), [{ id: "x" }]);
  } finally {
    delete process.env.REDIS_URL;
  }
});

test("Redis down: falls back to memory instead of failing the request", async () => {
  process.env.UPSTASH_REDIS_REST_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.UPSTASH_REDIS_REST_TOKEN = "wrong-token"; // the fake refuses it, like an outage
  const c = await fresh();
  const before = calls;
  await c.putItem("gold-notes", "9", { id: 9 });
  assert.deepEqual(await c.listItems("gold-notes"), [{ id: 9 }]);
  assert.ok(calls > before, "it did try Redis first");
});
