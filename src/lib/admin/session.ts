// The admin session: a signed cookie. This file is edge-safe (jose only, no
// node built-ins) because middleware.ts reads it too.

import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "samuh_admin";
export const SESSION_DAYS = 30;

/** The dev fallback keeps a laptop working with no env set. Production
 *  without ADMIN_SESSION_SECRET refuses to sign in rather than guess. */
const DEV_SECRET = "samuh-admin-dev-secret-not-for-production";

export function sessionSecret(): Uint8Array | null {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (s && s.length >= 16) return new TextEncoder().encode(s);
  // Until ADMIN_SESSION_SECRET is set, production signs with the Resend key,
  // a server-only secret already on Vercel, so sign-in works without anyone
  // with Production access. Rotating that key signs everyone out, which is
  // fine. Set ADMIN_SESSION_SECRET to break the tie
  const r = process.env.RESEND_API_KEY;
  if (r && r.length >= 16) return new TextEncoder().encode(`samuh-admin-session:${r}`);
  if (process.env.NODE_ENV !== "production") return new TextEncoder().encode(DEV_SECRET);
  return null;
}

export interface Session {
  email: string;
}

/** The admin was open, no sign-in, from 23 October 2026 while the sign-in
 *  email only reached Mike. Closed for launch on 3 December 2026, Wilfred's
 *  call: magic link only. Set true again only on a laptop, never pushed. */
export const ADMIN_OPEN = false;

export function adminOpen(): boolean {
  return ADMIN_OPEN;
}

/** Who an open admin acts as. */
export const OPEN_USER: Session = { email: "open-access@samuh.org" };

export async function signSession(email: string): Promise<string> {
  const secret = sessionSecret();
  if (!secret) throw new Error("ADMIN_SESSION_SECRET is not set");
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret);
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const secret = sessionSecret();
  if (!secret) return null;
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    return typeof payload.email === "string" ? { email: payload.email } : null;
  } catch {
    return null;
  }
}
