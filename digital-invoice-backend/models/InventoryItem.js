import mongoose, { Schema } from "mongoose";

const InventoryItemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    barcode: { type: String, default: "" },
    category: { type: Schema.Types.ObjectId, ref: "Category" },
    hsCode: { type: String, default: "" },
    hsDescription: { type: String, default: "" },
    uom: { type: String, default: "PCS" },
    site: { type: Schema.Types.ObjectId, ref: "Site" },
    stockBalance: { type: Number, default: 0 },
    image: { type: String, default: "" }, // base64 data URL
    isSale: { type: Boolean, default: true },
    isPurchase: { type: Boolean, default: false },
    isService: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.InventoryItem ||
  mongoose.model("InventoryItem", InventoryItemSchema);
