import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.NODE_ENV = "test";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/placeholder";
process.env.REDIS_URL = "redis://127.0.0.1:6379";
process.env.JWT_ACCESS_SECRET = "test-access-secret-123456";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-123456";
process.env.CSRF_SECRET = "test-csrf-secret-1234567890";

const { createApp } = await import("../src/app.js");

function getCookie(res, name) {
  const cookies = res.headers["set-cookie"] || [];
  for (const c of cookies) {
    if (c.startsWith(name + "=")) return c.split(";")[0].split("=").slice(1).join("=");
  }
  return null;
}
function cookieHeader(cookies) {
  return Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
}

describe("auth + csrf + isolation", () => {
  let mongo;
  let app;
  before(async () => {
    mongo = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongo.getUri();
    await mongoose.connect(process.env.MONGODB_URI);
    app = createApp();
  });
  after(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });
  beforeEach(async () => {
    const cols = mongoose.connection.collections;
    for (const k of Object.keys(cols)) await cols[k].deleteMany({});
  });

  async function registerAndLogin(agent, email = "a@example.com") {
    const csrfRes = await agent.get("/api/v1/auth/csrf");
    const csrf = getCookie(csrfRes, "XSRF-TOKEN");
    const reg = await agent
      .post("/api/v1/auth/register")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf)
      .send({ name: "User A", email, password: "password123" });
    return { reg, csrf: getCookie(reg, "XSRF-TOKEN") || csrf };
  }

  it("registers, returns me, and enforces CSRF on state-changing routes", async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get("/api/v1/auth/csrf");
    assert.equal(csrfRes.status, 200);
    const csrf = getCookie(csrfRes, "XSRF-TOKEN");
    assert.ok(csrf);

    const bad = await agent.post("/api/v1/auth/register").set("Origin", "http://localhost:5173").send({ name: "A", email: "a@example.com", password: "password123" });
    assert.equal(bad.status, 403);

    const ok = await agent
      .post("/api/v1/auth/register")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf)
      .send({ name: "A", email: "a@example.com", password: "password123" });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.user.email, "a@example.com");

    const me = await agent.get("/api/v1/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, "a@example.com");
  });

  it("rejects wrong origin on POST", async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get("/api/v1/auth/csrf");
    const csrf = getCookie(csrfRes, "XSRF-TOKEN");
    const res = await agent
      .post("/api/v1/auth/register")
      .set("Origin", "http://evil.example.com")
      .set("X-CSRF-Token", csrf)
      .send({ name: "A", email: "a@example.com", password: "password123" });
    assert.equal(res.status, 403);
  });

  it("login fails with invalid credentials", async () => {
    const agent = request.agent(app);
    await registerAndLogin(agent, "a@example.com");
    const agent2 = request.agent(app);
    const csrfRes = await agent2.get("/api/v1/auth/csrf");
    const csrf2 = getCookie(csrfRes, "XSRF-TOKEN");
    const bad = await agent2
      .post("/api/v1/auth/login")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf2)
      .send({ email: "a@example.com", password: "wrongpass" });
    assert.equal(bad.status, 401);
  });

  it("refresh rotates session and rejects reuse of old refresh token", async () => {
    const agent = request.agent(app);
    await registerAndLogin(agent, "a@example.com");

    const agent2 = request(app);
    const csrfRes = await agent2.get("/api/v1/auth/csrf");
    const csrf = getCookie(csrfRes, "XSRF-TOKEN");
    const login = await agent2
      .post("/api/v1/auth/login")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf)
      .set("Cookie", `XSRF-TOKEN=${csrf}`)
      .send({ email: "a@example.com", password: "password123" });
    assert.equal(login.status, 200);
    const refresh1 = getCookie(login, "refresh_token");
    const access1 = getCookie(login, "access_token");
    const csrf1 = getCookie(login, "XSRF-TOKEN");
    assert.ok(refresh1);

    const refreshRes = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf1)
      .set("Cookie", cookieHeader({ refresh_token: refresh1, access_token: access1, "XSRF-TOKEN": csrf1 }))
      .send({});
    assert.equal(refreshRes.status, 200);
    const refresh2 = getCookie(refreshRes, "refresh_token");
    assert.ok(refresh2);
    assert.notEqual(refresh2, refresh1);

    const reuse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf1)
      .set("Cookie", cookieHeader({ refresh_token: refresh1, "XSRF-TOKEN": csrf1 }))
      .send({});
    assert.equal(reuse.status, 401);

    const afterReuse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", getCookie(refreshRes, "XSRF-TOKEN") || csrf1)
      .set("Cookie", cookieHeader({ refresh_token: refresh2, "XSRF-TOKEN": getCookie(refreshRes, "XSRF-TOKEN") || csrf1 }))
      .send({});
    assert.equal(afterReuse.status, 401);
  });
});
