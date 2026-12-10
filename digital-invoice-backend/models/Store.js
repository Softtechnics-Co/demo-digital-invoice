import mongoose, { Schema } from "mongoose";

const StoreSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    site: { type: Schema.Types.ObjectId, ref: "Site" },
    active: { type: Boolean, default: true },
    default: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.Store || mongoose.model("Store", StoreSchema);
