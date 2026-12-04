import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// One shared admin password, set as ADMIN_PASSWORD on the Vercel project.
// Sessions are a signed expiry time in an httpOnly cookie; changing the
// password signs everyone out.

const COOKIE = "um_admin";
const SESSION_DAYS = 7;

export function isAdminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

function secret() {
  const password = process.env.ADMIN_PASSWORD ?? "";
  return createHash("sha256").update(`united-medwear-admin:${password}`).digest();
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function checkPassword(attempt: string) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return false;
  // Compare digests so the comparison takes the same time for any length.
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(attempt), hash(password));
}

export async function startSession() {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const value = `${expires}.${sign(String(expires))}`;
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expires),
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  if (!isAdminConfigured()) return false;
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [expires, signature] = value.split(".");
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  return safeEqual(signature, sign(expires));
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
