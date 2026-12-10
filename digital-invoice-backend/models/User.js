import mongoose, { Schema } from "mongoose";
import bcrypt from "bcryptjs";

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    // Email is now optional. If an email is given, it must be unique.
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    // For login and identity, at least one of NTN (7 digits) or CNIC (13 digits) is required.
    ntn: { type: String, trim: true, unique: true, sparse: true },
    cnic: { type: String, trim: true, unique: true, sparse: true },
    password: { type: String, required: true, minlength: 8 },
    role: { type: String, enum: ["admin", "staff"], default: "staff" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// One of NTN or CNIC is required
UserSchema.pre("validate", function (next) {
  if (!this.ntn && !this.cnic) {
    this.invalidate("ntn", "One of NTN or CNIC is required.");
  }
  next();
});

UserSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

UserSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

UserSchema.methods.toSafeObject = function () {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email || null,
    ntn: this.ntn || null,
    cnic: this.cnic || null,
    role: this.role,
  };
};

export default mongoose.models.User || mongoose.model("User", UserSchema);
