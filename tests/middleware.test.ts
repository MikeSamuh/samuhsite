import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, middleware } from "@/middleware";
import { ADMIN_API, ADMIN_BASE } from "@/lib/admin/paths";
import { SESSION_COOKIE, signSession } from "@/lib/admin/session";
import { ORIGIN, SECRET, STAFF, STRANGER, sessionFrom, setEnv, tamper } from "./app/api/_admin";

function request(path: string, cookie?: string, method = "GET") {
  return new NextRequest(`${ORIGIN}${path}`, { method, headers: cookie ? { cookie: `${SESSION_COOKIE}=${cookie}` } : {} });
}

/** NextResponse.next() marks itself with this header. */
const passed = (res: Response) => res.headers.get("x-middleware-next") === "1";

async function session(email = STAFF) {
  setEnv("ADMIN_SESSION_SECRET", SECRET);
  return signSession(email);
}

const PAGES = [ADMIN_BASE, `${ADMIN_BASE}/posts`, `${ADMIN_BASE}/posts/a-post`, `${ADMIN_BASE}/analytics`];
const API = [
  ["PUT", `${ADMIN_API}/cards`],
  ["DELETE", `${ADMIN_API}/cards`],
  ["PUT", `${ADMIN_API}/content/home`],
  ["DELETE", `${ADMIN_API}/content/home`],
  ["POST", `${ADMIN_API}/jobs`],
  ["PUT", `${ADMIN_API}/jobs/a-role`],
  ["DELETE", `${ADMIN_API}/jobs/a-role`],
  ["POST", `${ADMIN_API}/posts`],
  ["PUT", `${ADMIN_API}/posts/a-post`],
  ["DELETE", `${ADMIN_API}/posts/a-post`],
  ["PATCH", `${ADMIN_API}/reflections/abc`],
  ["DELETE", `${ADMIN_API}/reflections/abc`],
  ["POST", `${ADMIN_API}/upload`],
  ["POST", `${ADMIN_API}/logout`],
  ["GET", `${ADMIN_API}/anything-added-later`],
];

describe("the matcher", () => {
  it("covers the admin's pages and its API, as literals in step with paths.ts", () => {
    expect(config.matcher).toEqual([`${ADMIN_BASE}/:path*`, `${ADMIN_API}/:path*`]);
    expect(config.matcher).toEqual(["/hq-7h3k/:path*", "/api/hq-7h3k/:path*"]);
  });
});

describe("the public site", () => {
  it.each([["/"], ["/about"], ["/insights/a-post"], ["/api/lead"], ["/api/reflection"], ["/download/case-study"]])("lets %s through with no session", async (path) => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    expect(passed(await middleware(request(path)))).toBe(true);
  });
});

describe("the three doors that make a session", () => {
  it.each([
    [`${ADMIN_BASE}/login`],
    [`${ADMIN_BASE}/login?next=${ADMIN_BASE}/posts`],
    [`${ADMIN_BASE}/login/anything`],
    [`${ADMIN_API}/login`],
    [`${ADMIN_API}/auth`],
    [`${ADMIN_API}/auth?token=abc`],
  ])("lets %s through with no session", async (path) => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    expect(passed(await middleware(request(path)))).toBe(true);
  });

  it.each([[`${ADMIN_BASE}/login-as-someone`], [`${ADMIN_API}/loginx`], [`${ADMIN_API}/authority`]])("does not open %s, which only starts like one", async (path) => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    expect(passed(await middleware(request(path)))).toBe(false);
  });
});

describe("an admin page with no session", () => {
  it.each(PAGES.slice(1))("bounces %s to the login, remembering where it was going", async (path) => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const res = await middleware(request(path));
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get("location") ?? "");
    expect(to.origin).toBe(ORIGIN);
    expect(to.pathname).toBe(`${ADMIN_BASE}/login`);
    expect(to.searchParams.get("next")).toBe(path);
  });

  it("bounces the admin's front page to the login with no next", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const res = await middleware(request(ADMIN_BASE));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(`${ORIGIN}${ADMIN_BASE}/login`);
  });

  it("drops the query from where it was going", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const res = await middleware(request(`${ADMIN_BASE}/posts?draft=1&x=https://evil.example`));
    const to = new URL(res.headers.get("location") ?? "");
    expect([...to.searchParams.keys()]).toEqual(["next"]);
    expect(to.searchParams.get("next")).toBe(`${ADMIN_BASE}/posts`);
  });
});

describe("an admin API call with no session", () => {
  it.each(API)("answers 401 to %s %s", async (method, path) => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const res = await middleware(request(path, undefined, method));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Sign in required" });
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("a session that does not verify", () => {
  const cases: [string, () => Promise<string>][] = [
    ["a cookie that is not a token", async () => "not-a-token"],
    [
      "a session signed with another secret",
      async () => {
        setEnv("ADMIN_SESSION_SECRET", "another-secret-of-enough-length!");
        return signSession(STAFF);
      },
    ],
    ["a session whose address was changed after signing", async () => tamper(await session(STRANGER), STAFF)],
    [
      "a session older than its thirty days",
      async () => {
        setEnv("ADMIN_SESSION_SECRET", SECRET);
        return sessionFrom(31);
      },
    ],
  ];

  it.each(cases)("is refused on a page and on the API: %s", async (_name, make) => {
    const cookie = await make();
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const page = await middleware(request(`${ADMIN_BASE}/posts`, cookie));
    expect(page.status).toBe(307);
    expect(new URL(page.headers.get("location") ?? "").pathname).toBe(`${ADMIN_BASE}/login`);
    const api = await middleware(request(`${ADMIN_API}/posts`, cookie, "POST"));
    expect(api.status).toBe(401);
  });

  it("is refused in production when there is no secret to check it against", async () => {
    const cookie = await session();
    setEnv("ADMIN_SESSION_SECRET", undefined);
    setEnv("RESEND_API_KEY", undefined);
    setEnv("NODE_ENV", "production");
    expect((await middleware(request(`${ADMIN_API}/posts`, cookie, "POST"))).status).toBe(401);
  });

  it("is not read from any other cookie", async () => {
    const cookie = await session();
    const req = new NextRequest(`${ORIGIN}${ADMIN_API}/posts`, { method: "POST", headers: { cookie: `other=${cookie}` } });
    expect((await middleware(req)).status).toBe(401);
  });
});

describe("a valid session", () => {
  it.each(PAGES)("opens %s", async (path) => {
    expect(passed(await middleware(request(path, await session())))).toBe(true);
  });

  it.each(API)("lets %s %s through to its handler", async (method, path) => {
    expect(passed(await middleware(request(path, await session(), method)))).toBe(true);
  });

  // By design (docs/admin.md, "Signing in"): the middleware is edge-safe
  // and checks the signature only. An address taken off ADMIN_EMAILS is
  // turned away by currentUser() in each handler and page, which the
  // route tests cover with "a valid session for an address not on
  // ADMIN_EMAILS".
  it("passes a signed session whose address is not on ADMIN_EMAILS, leaving that check to currentUser()", async () => {
    setEnv("ADMIN_EMAILS", STAFF);
    expect(passed(await middleware(request(`${ADMIN_API}/posts`, await session(STRANGER), "POST")))).toBe(true);
  });
});
