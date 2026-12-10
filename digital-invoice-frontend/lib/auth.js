import { jwtVerify } from "jose";
import { cookies } from "next/headers";

// No fallback secret. If JWT_SECRET is not set, no token is valid
// (so that no forged token is accepted).
const secret = process.env.JWT_SECRET;
const encodedKey = secret && secret.length >= 32 ? new TextEncoder().encode(secret) : null;

export const COOKIE_NAME = "token";

// Tokens are issued by the backend (see digital-invoice-backend/utils/jwt.js).
// The frontend only ever verifies them — it never signs one — so both
// apps must share the same JWT_SECRET.
export async function verifyToken(token) {
  if (!encodedKey) return null;
  try {
    const { payload } = await jwtVerify(token, encodedKey, { algorithms: ["HS256"] });
    return payload;
  } catch {
    return null;
  }
}

// For use inside Server Components (relies on next/headers cookies()).
export async function getCurrentUser() {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}
