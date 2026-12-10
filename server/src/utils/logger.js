import pino from "pino";
import { env } from "../config.js";

const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "res.headers['set-cookie']",
  "body.password",
  "body.refreshToken",
  "body.token",
  "body.content", // never log file contents
  "file.buffer",
  "*.secret",
  "*.rawSecret",
  "*.match",
];

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : "info",
  redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
});

