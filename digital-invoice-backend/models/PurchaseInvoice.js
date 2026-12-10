import mongoose, { Schema } from "mongoose";

const ItemSchema = new Schema(
  {
    itemId: { type: Schema.Types.ObjectId, ref: "InventoryItem" },
    productCode: { type: String, default: "" },
    productName: { type: String, default: "" },
    warehouse: { type: String, default: "" },
    stockAvailable: { type: Number, default: 0 },
    qty: { type: Number, default: 0, min: 0 },
    unit: { type: String, default: "" },
    rate: { type: Number, default: 0, min: 0 },
    amount: { type: Number, default: 0 },
    discountPct: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    taxPct: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    netAmount: { type: Number, default: 0 },
  },
  { _id: false }
);

const PurchaseInvoiceSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    type: { type: String, enum: ["Credit", "Cash"], default: "Credit" },
    date: { type: Date, default: Date.now },
    supplier: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    remarks: { type: String, default: "" },
    previousBalance: { type: Number, default: 0 },
    items: { type: [ItemSchema], default: [] },
    totalQty: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    totalDiscount: { type: Number, default: 0 },
    totalTax: { type: Number, default: 0 },
    cartageAmount: { type: Number, default: 0 },
    totalNet: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.models.PurchaseInvoice || mongoose.model("PurchaseInvoice", PurchaseInvoiceSchema);
