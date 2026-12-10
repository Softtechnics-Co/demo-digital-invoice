import mongoose, { Schema } from "mongoose";

// Record of every important change: who did what, and when.
const AuditLogSchema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: "User" },
  actorName: { type: String, default: "" },
  action: { type: String, required: true }, // create | update | delete | cancel | credit-note | fbr-submit | login ...
  entity: { type: String, required: true, index: true }, // Invoice | User | Customer ...
  entityId: { type: String, default: "" },
  summary: { type: String, default: "" },
  at: { type: Date, default: Date.now, index: true },
});

export default mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema);
