import { afterEach, beforeEach, vi } from "vitest";

/** For every test, in both projects.
 *
 *  1. No network. `fetch` rejects unless the test puts its own stub in
 *     place, so a test can never reach Clarify, Resend, Turnstile, Vercel,
 *     Google or Redis by accident.
 *  2. No real document store. The admin's store is replaced by one in
 *     memory (tests/helpers/store.ts), emptied before each test, so
 *     nothing is written to .data/ and nothing reads production.
 *  3. The environment is put back after each test. */

vi.mock("@/lib/admin/store", async () => (await import("../helpers/store")).storeModule());

const ENV = { ...process.env };

beforeEach(async () => {
  (await import("../helpers/store")).resetStore();
  vi.stubGlobal(
    "fetch",
    vi.fn((input: unknown) => Promise.reject(new Error(`a test reached the network: ${String(input instanceof Request ? input.url : input)}`))),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  for (const k of Object.keys(process.env)) if (!(k in ENV)) delete process.env[k];
  Object.assign(process.env, ENV);
});
