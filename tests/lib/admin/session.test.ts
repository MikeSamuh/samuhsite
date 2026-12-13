import { decodeJwt, decodeProtectedHeader, SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { ADMIN_OPEN, OPEN_USER, SESSION_COOKIE, SESSION_DAYS, adminOpen, sessionSecret, signSession, verifySession } from "@/lib/admin/session";
import { SECRET, STAFF, sessionFrom, setEnv, tamper } from "../../app/api/_admin";

const text = (bytes: Uint8Array | null) => (bytes ? new TextDecoder().decode(bytes) : null);

describe("sessionSecret", () => {
  it("uses ADMIN_SESSION_SECRET when it has 16 characters or more", () => {
    setEnv("ADMIN_SESSION_SECRET", "0123456789abcdef");
    setEnv("RESEND_API_KEY", "re_a_resend_key_long_enough");
    expect(text(sessionSecret())).toBe("0123456789abcdef");
  });

  it("ignores an ADMIN_SESSION_SECRET shorter than 16 and derives from the Resend key", () => {
    setEnv("ADMIN_SESSION_SECRET", "0123456789abcde");
    setEnv("RESEND_API_KEY", "re_a_resend_key_long_enough");
    expect(text(sessionSecret())).toBe("samuh-admin-session:re_a_resend_key_long_enough");
  });

  it("falls back to the dev secret outside production when neither is usable", () => {
    setEnv("ADMIN_SESSION_SECRET", undefined);
    setEnv("RESEND_API_KEY", "short");
    expect(text(sessionSecret())).toBe("samuh-admin-dev-secret-not-for-production");
  });

  it("has no secret in production when neither is set", () => {
    setEnv("ADMIN_SESSION_SECRET", undefined);
    setEnv("RESEND_API_KEY", undefined);
    setEnv("NODE_ENV", "production");
    expect(sessionSecret()).toBeNull();
  });
});

describe("the open switch", () => {
  it("is closed: the admin needs the magic link", () => {
    expect(ADMIN_OPEN).toBe(false);
    expect(adminOpen()).toBe(false);
  });

  it("names the cookie, its life and the open user", () => {
    expect(SESSION_COOKIE).toBe("samuh_admin");
    expect(SESSION_DAYS).toBe(30);
    expect(OPEN_USER).toEqual({ email: "open-access@samuh.org" });
  });
});

describe("signSession and verifySession", () => {
  it("signs an HS256 token that carries the email and lasts SESSION_DAYS", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const token = await signSession(STAFF);
    expect(decodeProtectedHeader(token)).toEqual({ alg: "HS256" });
    const claims = decodeJwt(token);
    expect(claims.email).toBe(STAFF);
    expect(claims.exp! - claims.iat!).toBe(SESSION_DAYS * 24 * 60 * 60);
    expect(await verifySession(token)).toEqual({ email: STAFF });
  });

  it("refuses to sign in production with no secret", async () => {
    setEnv("ADMIN_SESSION_SECRET", undefined);
    setEnv("RESEND_API_KEY", undefined);
    setEnv("NODE_ENV", "production");
    await expect(signSession(STAFF)).rejects.toThrow("ADMIN_SESSION_SECRET is not set");
  });

  it("verifies nothing in production with no secret", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const token = await signSession(STAFF);
    setEnv("ADMIN_SESSION_SECRET", undefined);
    setEnv("RESEND_API_KEY", undefined);
    setEnv("NODE_ENV", "production");
    expect(await verifySession(token)).toBeNull();
  });

  it("answers null for no token, an empty one and one that is not a JWT", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession("")).toBeNull();
    expect(await verifySession("not-a-token")).toBeNull();
  });

  it("refuses a token signed with another secret", async () => {
    setEnv("ADMIN_SESSION_SECRET", "another-secret-of-enough-length!");
    const token = await signSession(STAFF);
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    expect(await verifySession(token)).toBeNull();
  });

  it("refuses a token whose payload was changed after signing", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const token = await signSession("stranger@example.com");
    expect(await verifySession(tamper(token, STAFF))).toBeNull();
  });

  it("accepts a session on its 29th day and refuses it after the 30th", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    expect(await verifySession(await sessionFrom(SESSION_DAYS - 1))).toEqual({ email: STAFF });
    expect(await verifySession(await sessionFrom(SESSION_DAYS + 1))).toBeNull();
  });

  it("refuses an unsigned token (alg none)", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const exp = Math.floor(Date.now() / 1000) + 3600;
    expect(await verifySession(`${b64({ alg: "none" })}.${b64({ email: STAFF, exp })}.`)).toBeNull();
  });

  it("refuses a token signed with another HMAC algorithm", async () => {
    const long = SECRET.padEnd(64, "x");
    setEnv("ADMIN_SESSION_SECRET", long);
    const key = new TextEncoder().encode(long);
    const token = await new SignJWT({ email: STAFF }).setProtectedHeader({ alg: "HS512" }).setExpirationTime("1h").sign(key);
    expect(await verifySession(token)).toBeNull();
  });

  it("refuses a correctly signed token whose email is not a string", async () => {
    setEnv("ADMIN_SESSION_SECRET", SECRET);
    const key = new TextEncoder().encode(SECRET);
    const noEmail = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(key);
    const numeric = await new SignJWT({ email: 7 }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(key);
    expect(await verifySession(noEmail)).toBeNull();
    expect(await verifySession(numeric)).toBeNull();
  });
});
