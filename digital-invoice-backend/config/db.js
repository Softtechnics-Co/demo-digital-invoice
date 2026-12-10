import mongoose from "mongoose";

// Serverless-safe: the connection is cached globally so that every
// invocation creates a new connection, and a failure does not call process.exit
// (otherwise Vercel throws FUNCTION_INVOCATION_FAILED).
let cached = globalThis.__mongoose;
if (!cached) cached = globalThis.__mongoose = { conn: null, promise: null };

export default async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI environment variable is not set");
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 8000,
      })
      .then((m) => {
        console.log("MongoDB connected");
        return m;
      })
      .catch((err) => {
        cached.promise = null; // the next request retries
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
