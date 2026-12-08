import mongoose from "mongoose";
import { Env } from "../../config/env";

let cachedConnectionPromise: Promise<typeof mongoose> | null = null;

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (cachedConnectionPromise) {
    return cachedConnectionPromise;
  }

  const mongoUri = Env.MONGO_URI || process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error(
      "MONGO_URI environment variable is not defined. Please check your .env file."
    );
  }

  cachedConnectionPromise = mongoose
    .connect(mongoUri)
    .then((conn) => {
      console.log("MongoDB connected successfully");
      return conn;
    })
    .catch((error) => {
      cachedConnectionPromise = null;
      console.error("MongoDB connection error:", error);
      throw error;
    });

  return cachedConnectionPromise;
};
