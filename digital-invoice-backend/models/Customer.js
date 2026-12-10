import mongoose, { Schema } from "mongoose";

const CustomerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    cnicNtn: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["Registered", "Unregistered", "Unregistered Distributor", "Retail Consumer"],
      default: "Unregistered",
    },
    phone: { type: String, default: "" },
    mobile: { type: String, default: "" },
    email: { type: String, default: "", lowercase: true, trim: true },
    address: { type: String, default: "" },
    strn: { type: String, default: "" },
    creditLimitDays: { type: Number, default: 0 },
    balance: { type: Number, default: 0 }, // receivable balance, updated as invoices are created/paid
    site: { type: Schema.Types.ObjectId, ref: "Site" },
    country: { type: String, default: "Pakistan" },
    state: { type: String, default: "" },
    city: { type: String, default: "" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Customer || mongoose.model("Customer", CustomerSchema);
