import jwt from "jsonwebtoken";

// The app will not start without JWT_SECRET (fail-fast). Weak/short
// secrets are also rejected so that brute-force attacks are not easy.
const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) {
  throw new Error("JWT_SECRET is missing from .env or is shorter than 32 characters.");
}

const ALGORITHM = "HS256";

export function signToken(payload) {
  return jwt.sign(payload, SECRET, { algorithm: ALGORITHM, expiresIn: "7d" });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, SECRET, { algorithms: [ALGORITHM] });
  } catch {
    return null;
  }
}
