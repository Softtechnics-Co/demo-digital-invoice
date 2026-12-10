import mongoose, { Schema } from "mongoose";

const SiteSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, default: "" },
    abbreviation: { type: String, default: "", trim: true, maxlength: 5 },
    country: { type: String, default: "" },
    state: { type: String, default: "" },
    city: { type: String, default: "" },
    active: { type: Boolean, default: true },
    default: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.Site || mongoose.model("Site", SiteSchema);
