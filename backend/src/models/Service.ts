import mongoose, { Document, Schema } from "mongoose";

export interface IService extends Document {
  slug: string;
  name: string;
  category: "presentation" | "report" | "planning" | "diagram" | "package" | "development";
  description: string;
  startingPrice: number;
  isCustomPrice: boolean;
  priceLabel?: string;
  deliveryDays: string;
  features: string[];
  isPackage: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const serviceSchema = new Schema<IService>(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ["presentation", "report", "planning", "diagram", "package", "development"],
      required: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    startingPrice: { type: Number, required: true, min: 0 },
    isCustomPrice: { type: Boolean, default: false },
    priceLabel: { type: String, trim: true, maxlength: 80 },
    deliveryDays: { type: String, required: true, default: "2-4 days" },
    features: [{ type: String, trim: true }],
    isPackage: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Service = mongoose.model<IService>("Service", serviceSchema);
