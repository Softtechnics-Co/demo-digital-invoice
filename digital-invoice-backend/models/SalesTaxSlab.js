import mongoose, { Schema } from "mongoose";

const SalesTaxSlabSchema = new Schema(
  {
    description: { type: String, required: true, trim: true }, // e.g. "Goods at standard rate"
    coaTaxAccount: { type: String, default: "SALES TAX - LIABILITY" },
    ratePct: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.SalesTaxSlab || mongoose.model("SalesTaxSlab", SalesTaxSlabSchema);
