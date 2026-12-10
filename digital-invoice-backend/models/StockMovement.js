import mongoose, { Schema } from "mongoose";

// One row per stock movement — a purchase (in) increases stockBalance on the
// linked InventoryItem, a sale (out) decreases it. Kept as an append-only log
// so Setups -> Inventory can show a running history, not just the current
// balance.
const StockMovementSchema = new Schema(
  {
    item: { type: Schema.Types.ObjectId, ref: "InventoryItem", required: true },
    type: { type: String, enum: ["in", "out"], required: true },
    qty: { type: Number, required: true, min: 0 },
    rate: { type: Number, default: 0 },
    date: { type: Date, default: Date.now },
    reference: { type: String, default: "" }, // invoice number for "out", supplier/PO for "in"
    note: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export default mongoose.models.StockMovement || mongoose.model("StockMovement", StockMovementSchema);
