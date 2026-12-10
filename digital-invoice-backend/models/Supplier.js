import mongoose, { Schema } from "mongoose";

const SupplierSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
    mobile: { type: String, default: "" },
    email: { type: String, default: "", lowercase: true, trim: true },
    creditLimitDays: { type: Number, default: 0 },
    currency: { type: String, default: "PKR" },
    gstNo: { type: String, default: "" },
    ntnNo: { type: String, default: "" },
    outstandingAccount: { type: String, required: true, default: "Payable To Supplier" },
    advanceAccount: { type: String, required: true, default: "Advance To Supplier" },
    province: { type: String, required: true },
    balance: { type: Number, default: 0 }, // payable balance, updated by credit purchase invoices
  },
  { timestamps: true }
);

export default mongoose.models.Supplier || mongoose.model("Supplier", SupplierSchema);
