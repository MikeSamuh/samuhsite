import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  allowedEmails,
  clearSessionCookie,
  consumeMagicToken,
  createMagicToken,
  currentUser,
  isAllowed,
  sendMagicLink,
  setSessionCookie,
} from "@/lib/admin/auth";
import { SESSION_COOKIE, SESSION_DAYS, verifySession } from "@/lib/admin/session";
import { memoryStore, storeKeys, ttlOf } from "../../helpers/store";
import { STAFF, STRANGER, STRANGERS, configureAdmin, jar, resetAdmin, setCookie, setEnv, signIn } from "../../app/api/_admin";

const resend = vi.hoisted(() => ({
  send: vi.fn<(message: Record<string, unknown>) => Promise<{ error: unknown }>>(),
  keys: [] as string[],
}));

vi.mock("next/headers", async () => (await import("../../app/api/_admin")).headersModule());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: resend.send };
    constructor(key: string) {
      resend.keys.push(key);
    }
  },
}));

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const LINK = "https://site.test/api/hq-7h3k/auth?token=abc";

beforeEach(() => {
  resetAdmin();
  resend.send.mockReset();
  resend.send.mockResolvedValue({ error: null });
  resend.keys.length = 0;
});

describe("allowedEmails and isAllowed", () => {
  it("falls back to the five default admins when ADMIN_EMAILS is unset or blank", () => {
    setEnv("ADMIN_EMAILS", undefined);
    const defaults = allowedEmails();
    expect(defaults).toHaveLength(5);
    expect(defaults).toContain("mike@samuh.org");
    setEnv("ADMIN_EMAILS", "   ");
    expect(allowedEmails()).toEqual(defaults);
  });

  it("replaces the defaults with ADMIN_EMAILS, split on commas and spaces, lowercased", () => {
    setEnv("ADMIN_EMAILS", " Staff@Example.com, second@example.com\nthird@example.com ,, ");
    expect(allowedEmails()).toEqual(["staff@example.com", "second@example.com", "third@example.com"]);
    expect(isAllowed("mike@samuh.org")).toBe(false);
  });

  it("matches an address whatever its case or padding", () => {
    setEnv("ADMIN_EMAILS", STAFF);
    expect(isAllowed("  STAFF@example.com ")).toBe(true);
    expect(isAllowed(STRANGER)).toBe(false);
    expect(isAllowed("")).toBe(false);
  });
});

describe("magic tokens", () => {
  it("stores the token's SHA-256, never the token, for fifteen minutes", async () => {
    const token = await createMagicToken("Staff@Example.com");
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const key = `auth:magic:${sha256(token)}`;
    expect(storeKeys()).toEqual([key]);
    expect(key).not.toContain(token);
    expect(await memoryStore.get(key)).toEqual({ email: STAFF });
    expect(ttlOf(key)).toBe(15 * 60);
  });

  it("issues a different token each time", async () => {
    expect(await createMagicToken(STAFF)).not.toBe(await createMagicToken(STAFF));
    expect(storeKeys()).toHaveLength(2);
  });

  it("works once: the first use returns the email and removes it, the second returns null", async () => {
    const token = await createMagicToken(STAFF);
    expect(await consumeMagicToken(token)).toBe(STAFF);
    expect(storeKeys()).toEqual([]);
    expect(await consumeMagicToken(token)).toBeNull();
  });

  it("returns null for a token that was never issued, and leaves the others alone", async () => {
    await createMagicToken(STAFF);
    expect(await consumeMagicToken("never-issued")).toBeNull();
    expect(storeKeys()).toHaveLength(1);
  });

  it("returns null once the store has dropped the token at its ttl", async () => {
    const token = await createMagicToken(STAFF);
    await memoryStore.del(`auth:magic:${sha256(token)}`);
    expect(await consumeMagicToken(token)).toBeNull();
  });
});

describe("sendMagicLink", () => {
  it("with no Resend key in dev, prints the link and hands it back", async () => {
    setEnv("RESEND_API_KEY", undefined);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await sendMagicLink(STAFF, LINK)).toEqual({ sent: false, devLink: LINK });
    expect(log.mock.calls[0][0]).toContain(LINK);
    expect(log.mock.calls[0][0]).toContain(STAFF);
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("with no Resend key in production, sends nothing and gives no link", async () => {
    setEnv("RESEND_API_KEY", undefined);
    setEnv("NODE_ENV", "production");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendMagicLink(STAFF, LINK)).toEqual({ sent: false });
    expect(error).toHaveBeenCalledOnce();
    expect(resend.send).not.toHaveBeenCalled();
  });

  it("emails the link through Resend from the onboarding sender", async () => {
    setEnv("RESEND_API_KEY", "re_test_key");
    setEnv("RESEND_FROM", undefined);
    expect(await sendMagicLink(STAFF, LINK)).toEqual({ sent: true });
    expect(resend.keys).toEqual(["re_test_key"]);
    expect(resend.send).toHaveBeenCalledOnce();
    const message = resend.send.mock.calls[0][0];
    expect(message.from).toBe("SAMUH admin <onboarding@resend.dev>");
    expect(message.to).toBe(STAFF);
    expect(message.subject).toBe("Your SAMUH admin sign-in link");
    expect(String(message.text).split("\n")).toContain(LINK);
    expect(message.text).toContain("It works once and expires in fifteen minutes.");
  });

  it("sends from RESEND_FROM when it is set", async () => {
    setEnv("RESEND_API_KEY", "re_test_key");
    setEnv("RESEND_FROM", "SAMUH <admin@example.com>");
    await sendMagicLink(STAFF, LINK);
    expect(resend.send.mock.calls[0][0].from).toBe("SAMUH <admin@example.com>");
  });

  it("reports not sent, with no link, when Resend answers an error", async () => {
    setEnv("RESEND_API_KEY", "re_test_key");
    resend.send.mockResolvedValue({ error: { message: "domain not verified" } });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendMagicLink(STAFF, LINK)).toEqual({ sent: false });
    expect(error).toHaveBeenCalledOnce();
  });
});

describe("the session cookie", () => {
  it("sets a signed, httpOnly, lax cookie for thirty days on the whole site", async () => {
    configureAdmin();
    await setSessionCookie(STAFF);
    expect(jar.sets).toHaveLength(1);
    const { name, value, options } = jar.sets[0];
    expect(name).toBe(SESSION_COOKIE);
    expect(await verifySession(value)).toEqual({ email: STAFF });
    expect(options).toEqual({ httpOnly: true, sameSite: "lax", secure: false, path: "/", maxAge: SESSION_DAYS * 24 * 60 * 60 });
  });

  it("marks the cookie secure in production", async () => {
    configureAdmin();
    setEnv("NODE_ENV", "production");
    await setSessionCookie(STAFF);
    expect(jar.sets[0].options.secure).toBe(true);
  });

  it("clears it with an empty value and a max age of zero", async () => {
    await clearSessionCookie();
    expect(jar.sets).toEqual([{ name: SESSION_COOKIE, value: "", options: { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 } }]);
  });
});

describe("currentUser", () => {
  it("is the signed-in team member", async () => {
    await signIn();
    expect(await currentUser()).toEqual({ email: STAFF });
  });

  it.each(STRANGERS)("is null with %s", async (_name, prepare) => {
    await prepare();
    expect(await currentUser()).toBeNull();
  });

  it("stops working the moment the address leaves ADMIN_EMAILS, with the cookie still live", async () => {
    await signIn();
    expect(await currentUser()).toEqual({ email: STAFF });
    setEnv("ADMIN_EMAILS", "someone-else@example.com");
    expect(await currentUser()).toBeNull();
  });

  it("checks the list without regard to the case the session was signed with", async () => {
    await signIn("Staff@Example.com");
    setEnv("ADMIN_EMAILS", STAFF);
    expect(await currentUser()).toEqual({ email: "Staff@Example.com" });
  });

  it("does not read any other cookie as a session", async () => {
    const token = await signIn();
    resetAdmin();
    jar.set("other", token);
    jar.sets.length = 0;
    expect(await currentUser()).toBeNull();
    setCookie(token);
    expect(await currentUser()).toEqual({ email: STAFF });
  });
});
