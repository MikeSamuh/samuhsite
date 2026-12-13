import type { Store, StoreKind } from "@/lib/admin/store";

/** The document store, in memory, for tests. Same interface as
 *  src/lib/admin/store.ts. Values are copied in and out as JSON, as the
 *  real backends do, so a test cannot pass by sharing an object.
 *  A ttl is recorded, not enforced: read it with `ttlOf`. */
// The maps live on globalThis, not in this module: after
// `vi.resetModules()` a test gets a fresh copy of this file, and the copy
// the mock holds and the copy the setup empties must still be one store.
const shared = globalThis as typeof globalThis & { __testStore?: { data: Map<string, string>; ttls: Map<string, number> } };
shared.__testStore ??= { data: new Map(), ttls: new Map() };
const { data, ttls } = shared.__testStore;

export const memoryStore: Store = {
  async get<T>(key: string) {
    const v = data.get(key);
    return v === undefined ? null : (JSON.parse(v) as T);
  },
  async set<T>(key: string, value: T, opts?: { ttl?: number }) {
    data.set(key, JSON.stringify(value));
    if (opts?.ttl) ttls.set(key, opts.ttl);
    else ttls.delete(key);
  },
  async del(key: string) {
    data.delete(key);
    ttls.delete(key);
  },
  async list(prefix: string) {
    return [...data.keys()].filter((k) => k.startsWith(prefix)).sort();
  },
};

export function resetStore() {
  data.clear();
  ttls.clear();
}

/** the ttl, in seconds, the last `set` of this key asked for */
export function ttlOf(key: string): number | undefined {
  return ttls.get(key);
}

/** every key now in the store */
export function storeKeys(): string[] {
  return [...data.keys()].sort();
}

/** What `vi.mock("@/lib/admin/store")` returns: the real module's two
 *  functions, over the store in memory. */
export function storeModule() {
  return {
    store: () => memoryStore,
    storeKind: (): StoreKind => "file",
  };
}
