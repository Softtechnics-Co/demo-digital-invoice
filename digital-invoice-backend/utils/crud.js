import { Router } from "express";
import { protect, adminOnly } from "../middleware/auth.js";
import { logAudit } from "./audit.js";

// The client is not allowed to set these fields (ownership / internal fields).
const PROTECTED_FIELDS = ["_id", "__v", "createdAt", "updatedAt", "createdBy"];

export function sanitizeBody(body) {
  const out = { ...(body || {}) };
  PROTECTED_FIELDS.forEach((k) => delete out[k]);
  return out;
}

// A dropdown left on "Select ..." sends "" for its ObjectId field, which Mongoose
// cannot cast. Turn those empty strings into null (= no link) before saving.
export function cleanObjectIds(Model, body) {
  const out = { ...body };
  for (const [path, type] of Object.entries(Model.schema.paths)) {
    if (type.instance === "ObjectId" && out[path] === "") out[path] = null;
  }
  return out;
}

function validationMessage(err) {
  if (err?.errors) {
    const first = Object.values(err.errors)[0];
    return first?.message || err.message;
  }
  return err?.message || "";
}

// Builds a standard REST router (list/get/create/update/delete) for a
// given Mongoose model.
//  - Reads: any logged-in user (staff or admin).
//  - Writes (create/update/delete): admin only by default, and every write goes to the audit log.
//    To let staff edit master data, pass { writeRole: "staff" }.
export function createCrudRouter(Model, { populate, writeRole = "admin" } = {}) {
  const router = Router();
  router.use(protect);

  const entity = Model.modelName;
  const requireWrite = writeRole === "admin" ? adminOnly : (req, res, next) => next();

  const label = (doc) => doc?.name || doc?.email || String(doc?._id || "");

  router.get("/", async (req, res) => {
    try {
      let query = Model.find({}).sort({ createdAt: -1 });
      if (populate) query = query.populate(populate);
      const docs = await query.lean();
      res.json({ success: true, data: docs });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, error: "Server error" });
    }
  });

  router.get("/:id", async (req, res) => {
    try {
      let query = Model.findById(req.params.id);
      if (populate) query = query.populate(populate);
      const doc = await query.lean();
      if (!doc) return res.status(404).json({ success: false, error: "Not found" });
      res.json({ success: true, data: doc });
    } catch {
      res.status(400).json({ success: false, error: "Invalid request" });
    }
  });

  router.post("/", requireWrite, async (req, res) => {
    try {
      const doc = await Model.create(cleanObjectIds(Model, sanitizeBody(req.body)));
      await logAudit(req, "create", entity, doc._id, label(doc));
      res.status(201).json({ success: true, data: doc });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ success: false, error: "A record with this value already exists." });
      }
      res.status(400).json({ success: false, error: `Invalid data: ${validationMessage(err)}` });
    }
  });

  router.put("/:id", requireWrite, async (req, res) => {
    try {
      const doc = await Model.findByIdAndUpdate(req.params.id, cleanObjectIds(Model, sanitizeBody(req.body)), {
        new: true,
        runValidators: true,
      });
      if (!doc) return res.status(404).json({ success: false, error: "Not found" });
      await logAudit(req, "update", entity, doc._id, label(doc));
      res.json({ success: true, data: doc });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ success: false, error: "A record with this value already exists." });
      }
      res.status(400).json({ success: false, error: `Invalid data: ${validationMessage(err)}` });
    }
  });

  router.delete("/:id", requireWrite, async (req, res) => {
    try {
      const doc = await Model.findByIdAndDelete(req.params.id);
      if (!doc) return res.status(404).json({ success: false, error: "Not found" });
      await logAudit(req, "delete", entity, doc._id, label(doc));
      res.json({ success: true, data: { id: req.params.id } });
    } catch {
      res.status(400).json({ success: false, error: "Invalid request" });
    }
  });

  return router;
}