import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/hq-7h3k/login/route";
import { memoryStore, storeKeys, ttlOf } from "../../../../helpers/store";
import { ORIGIN, STAFF, STRANGER, configureAdmin, jar, jsonRequest, resetAdmin, setEnv } from "../../_admin";

const resend = vi.hoisted(() => ({
  send: vi.fn<(message: Record<string, unknown>) => Promise<{ error: unknown }>>(),
}));

vi.mock("next/headers", async () => (await import("../../_admin")).headersModule());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: resend.send };
  },
}));

const REPLY = { ok: true, message: "If that address is on the team list, a sign-in link is on its way." };
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const post = (body: unknown) => POST(jsonRequest("/api/hq-7h3k/login", "POST", body));

beforeEach(() => {
  resetAdmin();
  configureAdmin();
  setEnv("RESEND_API_KEY", undefined);
  setEnv("RESEND_FROM", undefined);
  setEnv("ADMIN_ORIGIN", undefined);
  resend.send.mockReset();
  resend.send.mockResolvedValue({ error: null });
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("POST /api/hq-7h3k/login: what it refuses", () => {
  it.each([
    ["a body that is not JSON", "{ not json"],
    ["no email", {}],
    ["an email that is not a string", { email: 7 }],
    ["a blank email", { email: "   " }],
    ["an address with no @", { email: "staff.example.com" }],
    ["an address with no dot after the @", { email: "staff@example" }],
    ["an address with a space", { email: "sta ff@example.com" }],
  ])("answers 400 to %s and issues no token", async (_name, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, message: "Enter your work email." });
    expect(storeKeys()).toEqual([]);
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("answers 500 in production with no secret to sign a session with", async () => {
    setEnv("ADMIN_SESSION_SECRET", undefined);
    setEnv("NODE_ENV", "production");
    const res = await post({ email: STAFF });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, message: "Sign-in is not configured: ADMIN_SESSION_SECRET is missing." });
    expect(storeKeys()).toEqual([]);
  });
});

describe("POST /api/hq-7h3k/login: an address not on the list", () => {
  it("gets the same answer as one on the list, and nothing is issued or sent", async () => {
    setEnv("RESEND_API_KEY", "re_test_key");
    const stranger = await post({ email: STRANGER });
    expect(stranger.status).toBe(200);
    expect(await stranger.json()).toEqual(REPLY);
    expect(storeKeys()).toEqual([]);
    expect(resend.send).not.toHaveBeenCalled();

    const staff = await post({ email: STAFF });
    expect(staff.status).toBe(stranger.status);
    expect(await staff.json()).toEqual(REPLY);
  });

  it("gets no dev link either", async () => {
    const body = await (await post({ email: STRANGER })).json();
    expect(body).not.toHaveProperty("devLink");
  });
});

describe("POST /api/hq-7h3k/login: an address on the list", () => {
  it("stores a single-use token for fifteen minutes and emails a link that carries it", async () => {
    setEnv("RESEND_API_KEY", "re_test_key");
    const res = await post({ email: "  Staff@Example.com " });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(REPLY);

    expect(resend.send).toHaveBeenCalledOnce();
    const message = resend.send.mock.calls[0][0];
    expect(message.to).toBe(STAFF);
    expect(message.from).toBe("SAMUH admin <onboarding@resend.dev>");
    const link = String(message.text).split("\n").find((line) => line.startsWith("http")) ?? "";
    const url = new URL(link);
    expect(`${url.origin}${url.pathname}`).toBe(`${ORIGIN}/api/hq-7h3k/auth`);
    expect([...url.searchParams.keys()]).toEqual(["token"]);

    const key = `auth:magic:${sha256(url.searchParams.get("token") ?? "")}`;
    expect(storeKeys()).toEqual([key]);
    expect(await memoryStore.get(key)).toEqual({ email: STAFF });
    expect(ttlOf(key)).toBe(15 * 60);
  });

  it("does not sign anyone in by itself: no cookie is set", async () => {
    await post({ email: STAFF });
    expect(jar.sets).toEqual([]);
  });

  it("never puts the link in the answer when the email was sent", async () => {
    setEnv("RESEND_API_KEY", "re_test_key");
    const raw = await (await post({ email: STAFF })).text();
    expect(raw).not.toContain("token=");
  });

  it("hands the link back in dev when there is no Resend key", async () => {
    const body = await (await post({ email: STAFF })).json();
    expect(body).toMatchObject(REPLY);
    const url = new URL(body.devLink);
    expect(`${url.origin}${url.pathname}`).toBe(`${ORIGIN}/api/hq-7h3k/auth`);
    expect(storeKeys()).toEqual([`auth:magic:${sha256(url.searchParams.get("token") ?? "")}`]);
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("builds the link on ADMIN_ORIGIN when it is set", async () => {
    setEnv("ADMIN_ORIGIN", "https://admin.example.test");
    const body = await (await post({ email: STAFF })).json();
    expect(body.devLink.startsWith("https://admin.example.test/api/hq-7h3k/auth?token=")).toBe(true);
  });

  it.each([["/hq-7h3k"], ["/hq-7h3k/posts"], ["/hq-7h3k/posts/a-post?tab=seo"]])("carries next=%s on the link", async (next) => {
    const body = await (await post({ email: STAFF, next })).json();
    expect(new URL(body.devLink).searchParams.get("next")).toBe(next);
  });

  it.each([["https://evil.example/"], ["//evil.example"], ["/about"], ["/hq-7h3k-evil"], ["/hq-7h3k/a.b"], [7]])("drops next=%j from the link", async (next) => {
    const body = await (await post({ email: STAFF, next })).json();
    expect(new URL(body.devLink).searchParams.has("next")).toBe(false);
  });

  it("answers 500 when Resend refuses the email", async () => {
    setEnv("RESEND_API_KEY", "re_test_key");
    resend.send.mockResolvedValue({ error: { message: "domain not verified" } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post({ email: STAFF });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, message: "The sign-in email could not be sent. Check RESEND_API_KEY." });
  });

  it("answers 500, with no link, in production with no Resend key", async () => {
    setEnv("NODE_ENV", "production");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post({ email: STAFF });
    expect(res.status).toBe(500);
    expect(await res.json()).not.toHaveProperty("devLink");
  });
});
