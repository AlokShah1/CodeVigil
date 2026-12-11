import { ZodError } from "zod";
import { logger } from "../utils/logger.js";

export function notFound(_req, res) {
  res.status(404).json({ error: { code: "not_found", message: "Resource not found" } });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: "validation_error",
        message: "Invalid request",
        details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: { code: "payload_too_large", message: "Request payload too large" } });
  }
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: { code: "file_too_large", message: "Uploaded file is too large" } });
  }
  if (err?.name === "CastError") {
    return res.status(400).json({ error: { code: "invalid_id", message: "Invalid resource identifier" } });
  }
  const status = err.statusCode || err.status || 500;
  const code = err.code || (status >= 500 ? "internal_error" : "bad_request");
  const message = status >= 500 ? "Internal server error" : err.message || "Request failed";
  if (status >= 500) logger.error({ err }, "unhandled error");
  res.status(status).json({ error: { code, message } });
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function httpError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}
