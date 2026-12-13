import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setEnv } from "../../app/api/_admin";

/** The real store.ts, not the one in memory the setup puts in its place.
 *  Each test loads a fresh copy, with the working directory pointed at a
 *  temp folder so the file backend never touches the repo's .data/. */

type StoreModule = typeof import("@/lib/admin/store");

const upstash = vi.hoisted(() => ({
  made: [] as { url: string; token: string }[],
  get: vi.fn<(key: string) => Promise<unknown>>(),
  set: vi.fn<(key: string, value: unknown, opts?: { ex: number }) => Promise<void>>(),
  del: vi.fn<(key: string) => Promise<void>>(),
  scan: vi.fn<(cursor: string, opts: { match: string; count: number }) => Promise<[string, string[]]>>(),
}));

const tcp = vi.hoisted(() => ({
  made: [] as unknown[],
  on: vi.fn<(event: string, handler: (e: unknown) => void) => void>(),
  connect: vi.fn<() => Promise<void>>(),
  get: vi.fn<(key: string) => Promise<string | null>>(),
  set: vi.fn<(key: string, value: string, opts?: { EX: number }) => Promise<void>>(),
  del: vi.fn<(key: string) => Promise<void>>(),
  scan: vi.fn<(cursor: string, opts: { MATCH: string; COUNT: number }) => Promise<{ cursor: string; keys: string[] }>>(),
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {
    get = upstash.get;
    set = upstash.set;
    del = upstash.del;
    scan = upstash.scan;
    constructor(config: { url: string; token: string }) {
      upstash.made.push(config);
    }
  },
}));

vi.mock("redis", () => ({
  createClient: (options: unknown) => {
    tcp.made.push(options);
    return { on: tcp.on, connect: tcp.connect, get: tcp.get, set: tcp.set, del: tcp.del, scan: tcp.scan };
  },
}));

let dir: string;

async function load(): Promise<StoreModule> {
  vi.resetModules();
  return vi.importActual<StoreModule>("@/lib/admin/store");
}

const ENV = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN", "REDIS_URL"];

beforeEach(() => {
  for (const name of ENV) setEnv(name, undefined);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "samuh-store-test-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  upstash.made.length = 0;
  tcp.made.length = 0;
  for (const fn of [upstash.get, upstash.set, upstash.del, upstash.scan, tcp.on, tcp.connect, tcp.get, tcp.set, tcp.del, tcp.scan]) fn.mockReset();
  tcp.connect.mockResolvedValue();
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("which backend", () => {
  it("is files with nothing set", async () => {
    const { storeKind, store } = await load();
    expect(storeKind()).toBe("file");
    store();
    expect(upstash.made).toEqual([]);
    expect(tcp.made).toEqual([]);
  });

  it("is Upstash with its URL and token", async () => {
    setEnv("UPSTASH_REDIS_REST_URL", "https://upstash.test");
    setEnv("UPSTASH_REDIS_REST_TOKEN", "token-a");
    const { storeKind, store } = await load();
    expect(storeKind()).toBe("upstash");
    store();
    expect(upstash.made).toEqual([{ url: "https://upstash.test", token: "token-a" }]);
  });

  it("is Upstash with the KV_REST_API pair the integration also writes", async () => {
    setEnv("KV_REST_API_URL", "https://kv.test");
    setEnv("KV_REST_API_TOKEN", "token-b");
    const { storeKind, store } = await load();
    expect(storeKind()).toBe("upstash");
    store();
    expect(upstash.made).toEqual([{ url: "https://kv.test", token: "token-b" }]);
  });

  it("is not Upstash with a URL and no token", async () => {
    setEnv("UPSTASH_REDIS_REST_URL", "https://upstash.test");
    const { storeKind } = await load();
    expect(storeKind()).toBe("file");
  });

  it("is Redis with REDIS_URL alone", async () => {
    setEnv("REDIS_URL", "redis://redis.test:6379");
    const { storeKind, store } = await load();
    expect(storeKind()).toBe("redis");
    store();
    expect(upstash.made).toEqual([]);
  });

  it("is Upstash when both Upstash's pair and REDIS_URL are set", async () => {
    setEnv("UPSTASH_REDIS_REST_URL", "https://upstash.test");
    setEnv("UPSTASH_REDIS_REST_TOKEN", "token-a");
    setEnv("REDIS_URL", "redis://redis.test:6379");
    const { storeKind, store } = await load();
    expect(storeKind()).toBe("upstash");
    await store().del("k");
    expect(upstash.del).toHaveBeenCalledWith("k");
    expect(tcp.made).toEqual([]);
  });

  it("makes one store and keeps it", async () => {
    const { store } = await load();
    expect(store()).toBe(store());
  });
});

describe("the file backend", () => {
  const fileOf = (key: string) => path.join(dir, ".data", "store", `${encodeURIComponent(key)}.json`);

  it("writes each document to .data/store under the working directory, and reads it back", async () => {
    const { store } = await load();
    await store().set("post:hello", { title: "Hello" });
    expect(fs.existsSync(fileOf("post:hello"))).toBe(true);
    expect(JSON.parse(fs.readFileSync(fileOf("post:hello"), "utf8"))).toEqual({ v: { title: "Hello" } });
    expect(await store().get("post:hello")).toEqual({ title: "Hello" });
  });

  it("answers null for a key that was never set, before the folder exists", async () => {
    const { store } = await load();
    expect(await store().get("missing")).toBeNull();
    expect(await store().list("")).toEqual([]);
    expect(fs.existsSync(path.join(dir, ".data"))).toBe(false);
  });

  it("answers null for a file that is not JSON", async () => {
    const { store } = await load();
    await store().set("broken", 1);
    fs.writeFileSync(fileOf("broken"), "{ not json");
    expect(await store().get("broken")).toBeNull();
  });

  it("deletes a document, and deleting a missing one is not an error", async () => {
    const { store } = await load();
    await store().set("a", 1);
    await store().del("a");
    expect(await store().get("a")).toBeNull();
    await expect(store().del("a")).resolves.toBeUndefined();
  });

  it("lists the keys under a prefix, sorted, with their real names", async () => {
    const { store } = await load();
    await store().set("post:b", 1);
    await store().set("post:a/with slash", 1);
    await store().set("job:x", 1);
    fs.writeFileSync(path.join(dir, ".data", "store", "notes.txt"), "not a document");
    expect(await store().list("post:")).toEqual(["post:a/with slash", "post:b"]);
    expect(await store().list("job:")).toEqual(["job:x"]);
    expect(await store().list("none:")).toEqual([]);
  });

  it("keeps a document with a ttl until the ttl passes, then drops the file", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { store } = await load();
    await store().set("auth:magic:x", { email: "staff@example.com" }, { ttl: 900 });
    vi.advanceTimersByTime(899 * 1000);
    expect(await store().get("auth:magic:x")).toEqual({ email: "staff@example.com" });
    vi.advanceTimersByTime(2 * 1000);
    expect(await store().get("auth:magic:x")).toBeNull();
    expect(fs.existsSync(fileOf("auth:magic:x"))).toBe(false);
  });

  it("never expires a document set without a ttl", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { store } = await load();
    await store().set("content:home", { a: 1 });
    vi.advanceTimersByTime(365 * 24 * 60 * 60 * 1000);
    expect(await store().get("content:home")).toEqual({ a: 1 });
  });

  it("replaces a document on a second set, and a set without a ttl clears the old expiry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { store } = await load();
    await store().set("k", "first", { ttl: 1 });
    await store().set("k", "second");
    vi.advanceTimersByTime(5000);
    expect(await store().get("k")).toBe("second");
  });
});

describe("the Upstash backend", () => {
  async function upstashStore() {
    setEnv("UPSTASH_REDIS_REST_URL", "https://upstash.test");
    setEnv("UPSTASH_REDIS_REST_TOKEN", "token-a");
    return (await load()).store();
  }

  it("gets a value, and null for a missing one", async () => {
    const s = await upstashStore();
    upstash.get.mockResolvedValueOnce({ title: "Hello" }).mockResolvedValueOnce(null).mockResolvedValueOnce(undefined);
    expect(await s.get("post:hello")).toEqual({ title: "Hello" });
    expect(await s.get("missing")).toBeNull();
    expect(await s.get("missing")).toBeNull();
    expect(upstash.get).toHaveBeenCalledWith("post:hello");
  });

  it("sets a value as it is, with ex only when a ttl is given", async () => {
    const s = await upstashStore();
    await s.set("post:hello", { title: "Hello" });
    await s.set("auth:magic:x", { email: "staff@example.com" }, { ttl: 900 });
    expect(upstash.set.mock.calls).toEqual([
      ["post:hello", { title: "Hello" }],
      ["auth:magic:x", { email: "staff@example.com" }, { ex: 900 }],
    ]);
  });

  it("deletes by key", async () => {
    const s = await upstashStore();
    await s.del("post:hello");
    expect(upstash.del).toHaveBeenCalledWith("post:hello");
  });

  it("lists by scanning the prefix 200 at a time until the cursor is back at 0", async () => {
    const s = await upstashStore();
    upstash.scan.mockResolvedValueOnce(["17", ["post:b"]]).mockResolvedValueOnce(["0", ["post:a"]]);
    expect(await s.list("post:")).toEqual(["post:a", "post:b"]);
    expect(upstash.scan.mock.calls).toEqual([
      ["0", { match: "post:*", count: 200 }],
      ["17", { match: "post:*", count: 200 }],
    ]);
  });

  it("writes nothing to disk", async () => {
    const s = await upstashStore();
    await s.set("k", 1);
    expect(fs.existsSync(path.join(dir, ".data"))).toBe(false);
  });
});

describe("the Redis backend", () => {
  async function redisStore() {
    setEnv("REDIS_URL", "redis://redis.test:6379");
    return (await load()).store();
  }

  it("connects once, on first use, with a five second timeout, and keeps the client", async () => {
    const s = await redisStore();
    expect(tcp.made).toEqual([]);
    tcp.get.mockResolvedValue(null);
    await s.get("a");
    await s.get("b");
    expect(tcp.made).toEqual([{ url: "redis://redis.test:6379", socket: { connectTimeout: 5000 } }]);
    expect(tcp.connect).toHaveBeenCalledOnce();
    expect(tcp.on).toHaveBeenCalledWith("error", expect.any(Function));
  });

  it("logs a client error and carries on", async () => {
    const s = await redisStore();
    tcp.get.mockResolvedValue(null);
    await s.get("a");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = tcp.on.mock.calls[0][1];
    handler(new Error("socket closed"));
    expect(error).toHaveBeenCalledOnce();
  });

  it("tries to connect again after a failed connect", async () => {
    const s = await redisStore();
    tcp.connect.mockRejectedValueOnce(new Error("refused"));
    await expect(s.get("a")).rejects.toThrow("refused");
    tcp.get.mockResolvedValue(null);
    expect(await s.get("a")).toBeNull();
    expect(tcp.connect).toHaveBeenCalledTimes(2);
  });

  it("reads JSON, null for a missing key, and a value that is not JSON as it is", async () => {
    const s = await redisStore();
    tcp.get.mockResolvedValueOnce('{"title":"Hello"}').mockResolvedValueOnce(null).mockResolvedValueOnce("plain words");
    expect(await s.get("post:hello")).toEqual({ title: "Hello" });
    expect(await s.get("missing")).toBeNull();
    expect(await s.get("legacy")).toBe("plain words");
  });

  it("writes JSON, with EX only when a ttl is given", async () => {
    const s = await redisStore();
    await s.set("post:hello", { title: "Hello" });
    await s.set("auth:magic:x", { email: "staff@example.com" }, { ttl: 900 });
    expect(tcp.set.mock.calls).toEqual([
      ["post:hello", '{"title":"Hello"}'],
      ["auth:magic:x", '{"email":"staff@example.com"}', { EX: 900 }],
    ]);
  });

  it("deletes by key", async () => {
    const s = await redisStore();
    await s.del("post:hello");
    expect(tcp.del).toHaveBeenCalledWith("post:hello");
  });

  it("lists by scanning until the cursor is back at 0, without repeats, sorted", async () => {
    const s = await redisStore();
    tcp.scan.mockResolvedValueOnce({ cursor: "9", keys: ["post:b", "post:a"] }).mockResolvedValueOnce({ cursor: "0", keys: ["post:a", "post:c"] });
    expect(await s.list("post:")).toEqual(["post:a", "post:b", "post:c"]);
    expect(tcp.scan.mock.calls).toEqual([
      ["0", { MATCH: "post:*", COUNT: 200 }],
      ["9", { MATCH: "post:*", COUNT: 200 }],
    ]);
  });
});
