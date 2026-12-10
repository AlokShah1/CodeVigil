import { Queue } from "bullmq";
import IORedis from "ioredis";
import { env } from "../config.js";

export const SCAN_QUEUE_NAME = "scan-jobs";

let connection;
let scanQueue;

export function getRedisConnection() {
  if (!connection) {
    connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null, enableReadyCheck: true });
  }
  return connection;
}

export function getScanQueue() {
  if (!scanQueue) {
    scanQueue = new Queue(SCAN_QUEUE_NAME, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    });
  }
  return scanQueue;
}

export async function closeQueue() {
  if (scanQueue) await scanQueue.close();
  if (connection) await connection.quit();
  scanQueue = null;
  connection = null;
}

export function scanJobId(scanId) {
  return `scan-${scanId}`;
}

export async function requestScanCancel(scanId) {
  const redis = getRedisConnection();
  await redis.set(`cancel:scan:${scanId}`, "1", "EX", 60 * 60);
}

export async function isScanCancelRequested(scanId) {
  const redis = getRedisConnection();
  const v = await redis.get(`cancel:scan:${scanId}`);
  return v === "1";
}

export async function clearScanCancel(scanId) {
  const redis = getRedisConnection();
  await redis.del(`cancel:scan:${scanId}`);
}
