import { Router } from "express";
import AuditLog from "../models/AuditLog.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = Router();
router.use(protect, adminOnly);

// GET /api/audit?entity=Invoice&limit=200
router.get("/", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 200, 500);
    const filter = req.query.entity ? { entity: String(req.query.entity) } : {};
    const logs = await AuditLog.find(filter).sort({ at: -1 }).limit(limit).lean();
    res.json({ success: true, data: logs });
  } catch {
    res.status(500).json({ success: false, error: "Server error" });
  }
});

export default router;
