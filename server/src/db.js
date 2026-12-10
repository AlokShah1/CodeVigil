import mongoose from "mongoose";
import { env } from "./config.js";
import { logger } from "./utils/logger.js";

export async function connectDb(uri = env.MONGODB_URI) {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { autoIndex: true });
  logger.info({ msg: "mongodb connected" });
  return mongoose.connection;
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
