import { expect, it, vi } from "vitest";
import { SESSION_COOKIE, signSession } from "@/lib/admin/session";
import { storeKeys } from "../../helpers/store";

/** Shared by the server tests: a cookie jar to stand in for next/headers,
 *  spies to stand in for next/cache, and the sessions an admin route must
 *  accept or refuse. Not a test file.
 *
 *  A test file wires them in with:
 *    vi.mock("next/headers", async () => (await import("<path>/_admin")).headersModule());
 *    vi.mock("next/cache", async () => (await import("<path>/_admin")).cacheModule());
 */

export const STAFF = "staff@example.com";
export const STRANGER = "stranger@example.com";
export const SECRET = "a-test-session-secret-of-32-chars";
export const ORIGIN = "https://site.test";

export interface CookieOptions {
  httpOnly?: boolean;
  sameSite?: string;
  secure?: boolean;
  path?: string;
  maxAge?: number;
}

const values = new Map<string, string>();

/** What `await cookies()` gives a route: the request's cookies to read,
 *  and a record of every cookie the route set. */
export const jar = {
  sets: [] as { name: string; value: string; options: CookieOptions }[],
  get(name: string): { name: string; value: string } | undefined {
    const value = values.get(name);
    return value === undefined ? undefined : { name, value };
  },
  set(name: string, value: string, options: CookieOptions = {}) {
    jar.sets.push({ name, value, options });
    values.set(name, value);
  },
};

export function headersModule() {
  return { cookies: async () => jar };
}

export const cache = {
  revalidatePath: vi.fn<(path: string, type?: string) => void>(),
  revalidateTag: vi.fn<(tag: string) => void>(),
};

/** next/cache with no cache: `unstable_cache` hands back the function it
 *  was given, so every read reaches the store in memory. */
export function cacheModule() {
  return { ...cache, unstable_cache: <F>(fn: F): F => fn };
}

/** Call in a `beforeEach`. */
export function resetAdmin() {
  values.clear();
  jar.sets.length = 0;
  cache.revalidatePath.mockClear();
  cache.revalidateTag.mockClear();
}

/** process.env, writable: Next types NODE_ENV as read-only. */
export function setEnv(name: string, value: string | undefined) {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) delete env[name];
  else env[name] = value;
}

/** The team list and the secret, with no session yet. */
export function configureAdmin(emails = STAFF) {
  setEnv("ADMIN_SESSION_SECRET", SECRET);
  setEnv("ADMIN_EMAILS", emails);
}

/** Put a raw session cookie on the request. */
export function setCookie(value: string) {
  values.set(SESSION_COOKIE, value);
}

/** A signed-in team member on the request. */
export async function signIn(email = STAFF): Promise<string> {
  configureAdmin(email);
  const token = await signSession(email);
  setCookie(token);
  return token;
}

/** A session cookie signed `daysAgo` days ago. */
export async function sessionFrom(daysAgo: number, email = STAFF): Promise<string> {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  const token = await signSession(email);
  vi.useRealTimers();
  return token;
}

/** A token with its payload swapped for another address, signature kept. */
export function tamper(token: string, email: string): string {
  const [head, body, sig] = token.split(".");
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Record<string, unknown>;
  const forged = Buffer.from(JSON.stringify({ ...payload, email })).toString("base64url");
  return [head, forged, sig].join(".");
}

/** The sessions no admin route may accept. Each prepares the request's
 *  cookie; the team list holds STAFF only. */
export const STRANGERS: [string, () => Promise<void>][] = [
  ["no session cookie", async () => configureAdmin()],
  ["a cookie that is not a token", async () => { configureAdmin(); setCookie("not-a-token"); }],
  [
    "a session signed with another secret",
    async () => {
      setEnv("ADMIN_SESSION_SECRET", "another-secret-of-enough-length!");
      const token = await signSession(STAFF);
      configureAdmin();
      setCookie(token);
    },
  ],
  [
    "a session whose address was changed after signing",
    async () => {
      configureAdmin();
      setCookie(tamper(await signSession(STRANGER), STAFF));
    },
  ],
  [
    "a session older than its thirty days",
    async () => {
      configureAdmin();
      setCookie(await sessionFrom(31));
    },
  ],
  [
    "a valid session for an address not on ADMIN_EMAILS",
    async () => {
      configureAdmin();
      setCookie(await signSession(STRANGER));
    },
  ],
];

/** Registers one test per stranger: the handler answers 401 "Sign in
 *  required" and the store is left as `seed` made it. */
export function itRefusesStrangers(call: () => Promise<Response>, seed?: () => Promise<void>) {
  it.each(STRANGERS)("refuses %s", async (_name, prepare) => {
    await seed?.();
    const before = storeKeys();
    await prepare();
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Sign in required" });
    expect(storeKeys()).toEqual(before);
    expect(cache.revalidateTag).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
    expect(jar.sets).toEqual([]);
  });
}

export function jsonRequest(path: string, method: string, body?: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

export function params<T extends Record<string, string>>(value: T): { params: Promise<T> } {
  return { params: Promise.resolve(value) };
}
