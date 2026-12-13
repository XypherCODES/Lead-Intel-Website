// Owner login for /admin. One password (ADMIN_PASSWORD), no accounts.
// The session is a signed cookie "<expiry>.<hmac>"; changing the password signs everyone out.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "li_admin";
const SESSION_SECONDS = 60 * 60 * 12; // 12 hours

function password(): string | null {
  const p = process.env.ADMIN_PASSWORD ?? "";
  return p.length >= 12 ? p : null;
}

/** The dashboard is off unless a password of 12+ characters is set. */
export function adminEnabled(): boolean {
  return password() !== null;
}

function sign(payload: string, pw: string): string {
  const key = createHash("sha256").update(`lead-intel-admin:${pw}`).digest();
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function sameText(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(attempt: string): boolean {
  const pw = password();
  return pw !== null && sameText(attempt, pw);
}

export function makeSession(now = Date.now()): { value: string; maxAge: number } {
  const pw = password();
  if (!pw) throw new Error("ADMIN_PASSWORD is not set.");
  const exp = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return { value: `${exp}.${sign(exp, pw)}`, maxAge: SESSION_SECONDS };
}

export function validSession(value: string | undefined | null, now = Date.now()): boolean {
  const pw = password();
  if (!pw || !value) return false;
  const [exp, mac, extra] = value.split(".");
  if (!exp || !mac || extra !== undefined || !/^\d{1,12}$/.test(exp)) return false;
  if (Number(exp) * 1000 <= now) return false;
  return sameText(mac, sign(exp, pw));
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function sessionCookie(value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
