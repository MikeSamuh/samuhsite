import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/hq-7h3k/auth/route";
import { createMagicToken } from "@/lib/admin/auth";
import { SESSION_COOKIE, SESSION_DAYS, verifySession } from "@/lib/admin/session";
import { storeKeys } from "../../../../helpers/store";
import { ORIGIN, STAFF, STRANGER, configureAdmin, jar, resetAdmin, setEnv } from "../../_admin";

vi.mock("next/headers", async () => (await import("../../_admin")).headersModule());

const LOGIN_EXPIRED = `${ORIGIN}/hq-7h3k/login?error=expired`;
const open = (query: string) => GET(new Request(`${ORIGIN}/api/hq-7h3k/auth${query}`));

beforeEach(() => {
  resetAdmin();
  configureAdmin();
});

describe("GET /api/hq-7h3k/auth", () => {
  it("signs the browser in with a live token and sends it to the admin", async () => {
    const token = await createMagicToken(STAFF);
    const res = await open(`?token=${token}`);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(`${ORIGIN}/hq-7h3k`);
    expect(jar.sets).toHaveLength(1);
    expect(jar.sets[0].name).toBe(SESSION_COOKIE);
    expect(await verifySession(jar.sets[0].value)).toEqual({ email: STAFF });
    expect(jar.sets[0].options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 24 * 60 * 60 });
  });

  it("uses the token up: the same link a second time is refused", async () => {
    const token = await createMagicToken(STAFF);
    await open(`?token=${token}`);
    expect(storeKeys()).toEqual([]);
    resetAdmin();
    const again = await open(`?token=${token}`);
    expect(again.headers.get("location")).toBe(LOGIN_EXPIRED);
    expect(jar.sets).toEqual([]);
  });

  it.each([
    ["no token", ""],
    ["an empty token", "?token="],
    ["a token that was never issued", "?token=never-issued"],
  ])("refuses %s: back to the login, no cookie", async (_name, query) => {
    await createMagicToken(STAFF);
    const res = await open(query);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(LOGIN_EXPIRED);
    expect(jar.sets).toEqual([]);
    expect(storeKeys()).toHaveLength(1);
  });

  it("refuses a token whose address has left ADMIN_EMAILS since it was issued, and uses it up", async () => {
    const token = await createMagicToken(STAFF);
    setEnv("ADMIN_EMAILS", "someone-else@example.com");
    const res = await open(`?token=${token}`);
    expect(res.headers.get("location")).toBe(LOGIN_EXPIRED);
    expect(jar.sets).toEqual([]);
    expect(storeKeys()).toEqual([]);
  });

  it("refuses a token issued to an address that was never on the list", async () => {
    const token = await createMagicToken(STRANGER);
    const res = await open(`?token=${token}`);
    expect(res.headers.get("location")).toBe(LOGIN_EXPIRED);
    expect(jar.sets).toEqual([]);
  });

  it.each([
    ["/hq-7h3k", "/hq-7h3k"],
    ["/hq-7h3k/posts", "/hq-7h3k/posts"],
    ["/hq-7h3k/posts/a-post?tab=seo&x=1", "/hq-7h3k/posts/a-post?tab=seo&x=1"],
  ])("lands on next=%s after sign in", async (next, to) => {
    const token = await createMagicToken(STAFF);
    const res = await open(`?token=${token}&next=${encodeURIComponent(next)}`);
    expect(res.headers.get("location")).toBe(`${ORIGIN}${to}`);
  });

  it.each([
    ["https://evil.example/"],
    ["//evil.example"],
    ["/"],
    ["/about"],
    ["/hq-7h3k-evil"],
    ["/hq-7h3kevil/x"],
    ["/hq-7h3k/..\\evil"],
    ["/hq-7h3k/@evil.example"],
    ["/hq-7h3k/x#frag"],
    ["/hq-7h3k/a.b"],
    ["/hq-7h3k/a b"],
    ["javascript:alert(1)"],
  ])("ignores next=%s and lands on the admin", async (next) => {
    const token = await createMagicToken(STAFF);
    const res = await open(`?token=${token}&next=${encodeURIComponent(next)}`);
    expect(res.headers.get("location")).toBe(`${ORIGIN}/hq-7h3k`);
    expect(jar.sets).toHaveLength(1);
  });

  it("never redirects off the site it was opened on", async () => {
    const nexts = ["/hq-7h3k//evil.example", "/hq-7h3k/%2F%2Fevil.example", "/hq-7h3k/%2e%2e/%2e%2e/evil", "/hq-7h3k/?u=https%3A%2F%2Fevil.example"];
    for (const next of nexts) {
      const token = await createMagicToken(STAFF);
      const res = await open(`?token=${token}&next=${encodeURIComponent(next)}`);
      expect(new URL(res.headers.get("location") ?? "").origin).toBe(ORIGIN);
    }
  });

  // Current behaviour, reported: an encoded ".." passes the check on `next`,
  // and the URL parser then resolves it, so the link can land on a page of
  // this site outside the admin. It cannot leave the site.
  it("lets an encoded .. in next land outside the admin, on the same site", async () => {
    const token = await createMagicToken(STAFF);
    const res = await open(`?token=${token}&next=${encodeURIComponent("/hq-7h3k/%2e%2e/about")}`);
    expect(res.headers.get("location")).toBe(`${ORIGIN}/about`);
  });
});
