import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/hq-7h3k/logout/route";
import { currentUser } from "@/lib/admin/auth";
import { SESSION_COOKIE } from "@/lib/admin/session";
import { ORIGIN, STAFF, jar, resetAdmin, signIn } from "../../_admin";

vi.mock("next/headers", async () => (await import("../../_admin")).headersModule());

beforeEach(() => resetAdmin());

const post = () => POST(new Request(`${ORIGIN}/api/hq-7h3k/logout`, { method: "POST" }));

describe("POST /api/hq-7h3k/logout", () => {
  it("clears the session cookie and sends the browser to the login with a 303", async () => {
    await signIn();
    expect(await currentUser()).toEqual({ email: STAFF });
    const res = await post();
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`${ORIGIN}/hq-7h3k/login`);
    expect(jar.sets).toEqual([{ name: SESSION_COOKIE, value: "", options: { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 } }]);
    expect(await currentUser()).toBeNull();
  });

  it("answers the same with no session to clear", async () => {
    const res = await post();
    expect(res.status).toBe(303);
    expect(jar.sets).toHaveLength(1);
  });
});
