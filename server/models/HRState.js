import mongoose from "mongoose";

const hrStateSchema = new mongoose.Schema({
  _id: { type: String, default: "primary" },
  state: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });

const HRState = mongoose.models.HRState || mongoose.model("HRState", hrStateSchema);

export default HRState;
