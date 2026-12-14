import mongoose from "mongoose";

const connectDB = async () => {
  const { MONGO_URI } = process.env;
  if (!MONGO_URI) {
    throw new Error("MONGO_URI is missing. Add it to server/.env before starting the server.");
  }

  await mongoose.connect(MONGO_URI);
  console.log("MongoDB connected.");
};

export default connectDB;
