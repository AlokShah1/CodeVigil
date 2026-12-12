import { createServer } from "node:http";
import { createApp } from "./app.js";
import { connectDb, disconnectDb } from "./db.js";
import { env } from "./config.js";
import { logger } from "./utils/logger.js";
import { ensureDir } from "./utils/files.js";
import { closeQueue, getRedisConnection, getScanQueue } from "./services/queue.js";
import { startWorker } from "./worker.js";

async function main() {
  ensureDir(env.STAGING_DIR);
  ensureDir(env.WORKER_TMP_DIR);
  await connectDb();
  // touch redis/queue early so misconfig fails fast
  const redis = getRedisConnection();
  await redis.ping();
  getScanQueue();

  let workerHandle = null;
  if (env.ENABLE_EMBEDDED_WORKER) {
    workerHandle = await startWorker();
  }

  const app = createApp();
  const server = createServer(app);
  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, embeddedWorker: env.ENABLE_EMBEDDED_WORKER }, "CodeVigil API listening");
  });

  const shutdown = async () => {
    logger.info("api shutting down");
    server.close();
    if (workerHandle) await workerHandle.close();
    await closeQueue();
    await disconnectDb();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
