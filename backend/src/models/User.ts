import mongoose, { Document, Schema } from "mongoose";

export type UserRole = "student" | "admin";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  whatsappNumber: string;
  collegeName?: string;
  department?: string;
  semester?: string;
  university?: string;
  emailVerified: boolean;
  emailVerificationTokenHash?: string;
  emailVerificationExpiresAt?: Date;
  consentAcceptedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["student", "admin"], default: "student", index: true },
    whatsappNumber: { type: String, required: true, trim: true },
    collegeName: { type: String, trim: true, maxlength: 200 },
    department: { type: String, trim: true, maxlength: 120 },
    semester: { type: String, trim: true, maxlength: 40 },
    university: { type: String, trim: true, maxlength: 200 },
    emailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    consentAcceptedAt: { type: Date },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>("User", userSchema);
