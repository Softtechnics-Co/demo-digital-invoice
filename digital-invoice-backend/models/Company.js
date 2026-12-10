import mongoose, { Schema } from "mongoose";

const CompanySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    cnicNtn: { type: String, default: "", trim: true },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
    mobile: { type: String, default: "" },
    email: { type: String, default: "", lowercase: true, trim: true },
    website: { type: String, default: "" },
    country: { type: String, default: "Pakistan" },
    state: { type: String, default: "" },
    city: { type: String, default: "" },
    logo: { type: String, default: "" }, // base64 data URL
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Company || mongoose.model("Company", CompanySchema);
