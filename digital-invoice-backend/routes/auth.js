import { Router } from "express";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";
import { signToken, verifyToken } from "../utils/jwt.js";
import { protect } from "../middleware/auth.js";

const router = Router();

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  // In production, set COOKIE_DOMAIN (e.g. ".yourdomain.com") in .env so
  // the cookie is shared between the frontend and backend subdomains.
  ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
};

// Protection against brute-force: max 10 login attempts per IP in 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: "Too many login attempts. Try again after 15 minutes." },
});

// Keeps only digits: "12-3456789-0" -> "1234567890", "35201-1234567-1" -> "3520112345671"
const digitsOnly = (value) => String(value ?? "").replace(/\D/g, "");

// NTN = 7 digits, CNIC = 13 digits. Returns null if invalid.
const normalizeNtn = (value) => {
  const d = digitsOnly(value);
  return d.length === 7 ? d : null;
};
const normalizeCnic = (value) => {
  const d = digitsOnly(value);
  return d.length === 13 ? d : null;
};

// GET /api/auth/bootstrap-status -> tells the frontend whether /signup
// should behave as "create the first admin" or "admin-only"
router.get("/bootstrap-status", async (req, res) => {
  try {
    const count = await User.countDocuments();
    res.json({ success: true, data: { bootstrapNeeded: count === 0 } });
  } catch {
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// POST /api/auth/signup
// Required: name, password (8+), and at least one of NTN or CNIC.
// Email is optional.
router.post("/signup", async (req, res) => {
  try {
    const { name, email: rawEmail, password, ntn: rawNtn, cnic: rawCnic } = req.body || {};
    let { role } = req.body || {};

    if (!name || !password) {
      return res
        .status(400)
        .json({ success: false, error: "Name and password are required." });
    }
    if (typeof password !== "string" || password.length < 8) {
      return res
        .status(400)
        .json({ success: false, error: "Password must be at least 8 characters long." });
    }

    const ntn = rawNtn ? normalizeNtn(rawNtn) : null;
    const cnic = rawCnic ? normalizeCnic(rawCnic) : null;

    if (rawNtn && !ntn) {
      return res.status(400).json({ success: false, error: "NTN must be 7 digits." });
    }
    if (rawCnic && !cnic) {
      return res.status(400).json({ success: false, error: "CNIC must be 13 digits." });
    }
    if (!ntn && !cnic) {
      return res
        .status(400)
        .json({ success: false, error: "One of NTN or CNIC is required." });
    }

    const email =
      typeof rawEmail === "string" && rawEmail.trim() ? rawEmail.trim().toLowerCase() : null;
    if (email && !email.includes("@")) {
      return res.status(400).json({ success: false, error: "Email format is invalid." });
    }

    const existingCount = await User.countDocuments();

    if (existingCount === 0) {
      // Bootstrap: first account in the system is always admin
      role = "admin";
    } else {
      // Every account after that requires a logged-in admin
      const token = req.cookies?.token;
      const current = token ? verifyToken(token) : null;
      const actor = current ? await User.findById(current.id).select("role active").lean() : null;
      if (!actor || actor.role !== "admin" || actor.active === false) {
        return res
          .status(403)
          .json({ success: false, error: "Only an admin can create new accounts." });
      }
      role = role === "admin" ? "admin" : "staff";
    }

    const user = await User.create({
      name,
      password,
      role,
      ...(email ? { email } : {}),
      ...(ntn ? { ntn } : {}),
      ...(cnic ? { cnic } : {}),
    });
    res.status(201).json({ success: true, data: user.toSafeObject() });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ success: false, error: "An account with this email, NTN or CNIC already exists." });
    }
    if (err.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      return res
        .status(400)
        .json({ success: false, error: first?.message || "Invalid data" });
    }
    res.status(400).json({ success: false, error: "Invalid data" });
  }
});

// POST /api/auth/login
// Body: { identifier, password } — identifier = NTN or CNIC or email
// ({ email, password } also works for older clients)
router.post("/login", loginLimiter, async (req, res) => {
  try {
    const identifier = req.body?.identifier ?? req.body?.email;
    const { password } = req.body || {};

    if (
      !identifier ||
      !password ||
      typeof identifier !== "string" ||
      typeof password !== "string"
    ) {
      return res
        .status(400)
        .json({ success: false, error: "NTN/CNIC and password are required." });
    }

    const raw = identifier.trim();
    let query;

    if (raw.includes("@")) {
      query = { email: raw.toLowerCase() };
    } else {
      const or = [];
      const ntn = normalizeNtn(raw);
      const cnic = normalizeCnic(raw);
      if (ntn) or.push({ ntn });
      if (cnic) or.push({ cnic });
      if (or.length === 0) {
        return res
          .status(400)
          .json({ success: false, error: "Enter a 7-digit NTN or a 13-digit CNIC." });
      }
      query = { $or: or };
    }

    const user = await User.findOne(query);
    if (!user || !(await user.comparePassword(password))) {
      return res
        .status(401)
        .json({ success: false, error: "NTN/CNIC or password is incorrect." });
    }
    if (user.active === false) {
      return res
        .status(403)
        .json({ success: false, error: "This account is disabled. Contact the admin." });
    }

    const token = signToken({
      id: user._id.toString(),
      name: user.name,
      email: user.email || null,
      role: user.role,
    });

    res.cookie("token", token, COOKIE_OPTS);
    res.json({ success: true, data: user.toSafeObject() });
  } catch {
    res.status(400).json({ success: false, error: "Invalid request" });
  }
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  res.clearCookie("token", { ...COOKIE_OPTS, maxAge: undefined });
  res.json({ success: true });
});

// GET /api/auth/me
router.get("/me", protect, (req, res) => {
  res.json({ success: true, data: req.user });
});

export default router;
