import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadEnv } from "../src/config.js";

describe("env validation", () => {
  it("rejects missing required secrets", () => {
    assert.throws(
      () => loadEnv({ NODE_ENV: "production", CLIENT_ORIGIN: "https://app.example.com", MONGODB_URI: "mongodb://x", REDIS_URL: "redis://x" }),
      /Invalid environment configuration/
    );
  });

  it("requires COOKIE_SECURE=true in production", () => {
    assert.throws(
      () => loadEnv({
        NODE_ENV: "production",
        CLIENT_ORIGIN: "https://app.example.com",
        MONGODB_URI: "mongodb://x",
        REDIS_URL: "redis://x",
        JWT_ACCESS_SECRET: "a-very-long-access-secret",
        JWT_REFRESH_SECRET: "a-very-long-refresh-secret",
        CSRF_SECRET: "a-very-long-csrf-secret",
        COOKIE_SECURE: "false",
      }),
      /COOKIE_SECURE/
    );
  });

  it("parses valid config", () => {
    const env = loadEnv({
      NODE_ENV: "development",
      CLIENT_ORIGIN: "http://localhost:5173",
      MONGODB_URI: "mongodb://localhost:27017/codevigil",
      REDIS_URL: "redis://localhost:6379",
      JWT_ACCESS_SECRET: "a-very-long-access-secret",
      JWT_REFRESH_SECRET: "a-very-long-refresh-secret",
      CSRF_SECRET: "a-very-long-csrf-secret",
    });
    assert.deepEqual(env.clientOrigins, ["http://localhost:5173"]);
    assert.equal(env.PORT, 4000);
  });
});
