import mongoose, { Schema } from "mongoose";

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model<ICounter>("Counter", counterSchema);

export async function generateNextEnquiryId(): Promise<string> {
  const year = new Date().getFullYear();
  const key = `enquiry-${year}`;
  const doc = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { returnDocument: "after", upsert: true }
  );
  const padded = String(doc.seq).padStart(3, "0");
  return `CC-${year}-${padded}`;
}
