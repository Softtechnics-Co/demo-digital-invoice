import AuditLog from "../models/AuditLog.js";

// Saves an audit entry. The main operation does not stop even if this fails.
export async function logAudit(req, action, entity, entityId, summary = "") {
  try {
    await AuditLog.create({
      actor: req.user?.id,
      actorName: req.user?.name || "",
      action,
      entity,
      entityId: entityId ? String(entityId) : "",
      summary: String(summary).slice(0, 500),
    });
  } catch (err) {
    console.error("audit log failed:", err.message);
  }
}
