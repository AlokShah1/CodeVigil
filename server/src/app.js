import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { env } from "./config.js";
import { logger } from "./utils/logger.js";
import { csrfProtection } from "./middleware/csrf.js";
import { notFound, errorHandler } from "./middleware/errors.js";
import { generalLimiter } from "./middleware/rateLimit.js";
import { authRouter } from "./routes/auth.js";
import { authGoogleRouter } from "./routes/authGoogle.js";
import { authGithubRouter } from "./routes/authGithub.js";
import { authEmailRouter } from "./routes/authEmail.js";
import { scansRouter } from "./routes/scans.js";
import { settingsRouter } from "./routes/settings.js";
import { reportsRouter } from "./routes/reports.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.use(helmet({
    contentSecurityPolicy: env.NODE_ENV === "production" ? undefined : false,
    crossOriginEmbedderPolicy: false,
  }));
  app.use(cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true); // allow non-browser / same-origin
      if (env.clientOrigins.includes(origin)) return cb(null, true);
      const err = new Error('Not allowed by CORS'); err.statusCode = 403; err.code = 'cors_origin'; return cb(err);
    },
    credentials: true,
  }));
  app.use(generalLimiter);
  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ extended: false, limit: "256kb" }));
  app.use(cookieParser());
  app.use(pinoHttp({
    logger,
    autoLogging: { ignore: (req) => req.url === "/api/v1/health" },
    redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
  }));

  app.get("/api/v1/health", (_req, res) => {
    res.json({ ok: true, service: "codevigil-api", time: new Date().toISOString() });
  });

  // CSRF protection for state-changing routes
  app.use("/api/v1", csrfProtection);

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/auth", authGoogleRouter);
  app.use("/api/v1/auth", authGithubRouter);
  app.use("/api/v1/auth", authEmailRouter);
  app.use("/api/v1/scans", scansRouter);
  app.use("/api/v1/settings", settingsRouter);
  app.use("/api/v1/reports", reportsRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}


