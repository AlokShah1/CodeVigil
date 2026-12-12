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
process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
process.env.GOOGLE_CLIENT_SECRET = "test-google-client-secret";
process.env.GOOGLE_CALLBACK_URL = "https://api.example.com/api/v1/auth/google/callback";
process.env.GITHUB_CLIENT_ID = "test-github-client-id";
process.env.GITHUB_CLIENT_SECRET = "test-github-client-secret";
process.env.GITHUB_CALLBACK_URL = "https://api.example.com/api/v1/auth/github/callback";

const { createApp } = await import("../src/app.js");
const { User } = await import("../src/models/User.js");
const { Scan } = await import("../src/models/Scan.js");
const { Finding } = await import("../src/models/Finding.js");
const { hashToken } = await import("../src/services/authService.js");
const { resolveGoogleUser, validateIdTokenClaims, getGoogleAuthUrl } = await import("../src/services/googleOAuth.js");
const {
  getGithubAuthUrl,
  selectVerifiedGithubEmail,
  resolveGithubUser,
} = await import("../src/services/githubOAuth.js");
const { sendEmail } = await import("../src/services/resend.js");

function getCookie(res, name) {
  const cookies = res.headers["set-cookie"] || [];
  for (const c of cookies) {
    if (c.startsWith(name + "=")) return c.split(";")[0].split("=").slice(1).join("=");
  }
  return null;
}

describe("email flows, google oauth, csrf json, and scan security", () => {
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

  it("returns csrfToken in JSON for cross-origin clients and allows header submission", async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get("/api/v1/auth/csrf");
    assert.equal(csrfRes.status, 200);
    assert.match(csrfRes.headers["cache-control"] || "", /no-store/);
    assert.ok(csrfRes.body.csrfToken);
    assert.equal(csrfRes.body.csrfToken, getCookie(csrfRes, "XSRF-TOKEN"));

    const reg = await agent
      .post("/api/v1/auth/register")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrfRes.body.csrfToken)
      .send({ name: "Cross Origin", email: "cross@example.com", password: "password123" });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.csrfToken);
    assert.equal(reg.body.user.emailVerified, false);

    // Subsequent authenticated POST (email/request) using fresh /csrf token succeeds
    const freshCsrf = await agent.get("/api/v1/auth/csrf");
    const verifyReq = await agent
      .post("/api/v1/auth/email/request")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", freshCsrf.body.csrfToken)
      .send({ email: "cross@example.com" });
    assert.equal(verifyReq.status, 200);
  });

  it("does not leak unknown email on password/forgot and resets password with case-insensitive email", async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get("/api/v1/auth/csrf");
    const csrf = csrfRes.body.csrfToken;

    const reg = await agent
      .post("/api/v1/auth/register")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Reset User", email: "reset@example.com", password: "oldpassword1" });
    assert.equal(reg.status, 201);
    const regCsrf = reg.body.csrfToken;

    // Non-existent user should still return 200 (no email enumeration)
    const unknownForgot = await agent
      .post("/api/v1/auth/password/forgot")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", regCsrf)
      .send({ email: "Nobody@Example.com" });
    assert.equal(unknownForgot.status, 200);

    // Seed deterministic token for existing user and test uppercase email normalization
    const token = "reset-token-123456";
    await User.updateOne(
      { email: "reset@example.com" },
      { $set: { passwordResetTokenHash: hashToken(token), passwordResetExpires: new Date(Date.now() + 60_000) } }
    );

    const resetRes = await agent
      .post("/api/v1/auth/password/reset")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", regCsrf)
      .send({ email: "RESET@EXAMPLE.COM", token, newPassword: "newpassword1" });
    assert.equal(resetRes.status, 200);

    // Old password must fail, new password must succeed
    const agent2 = request.agent(app);
    const csrf2 = (await agent2.get("/api/v1/auth/csrf")).body.csrfToken;
    const badLogin = await agent2
      .post("/api/v1/auth/login")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf2)
      .send({ email: "reset@example.com", password: "oldpassword1" });
    assert.equal(badLogin.status, 401);

    const goodLogin = await agent2
      .post("/api/v1/auth/login")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf2)
      .send({ email: "reset@example.com", password: "newpassword1" });
    assert.equal(goodLogin.status, 200);
  });

  it("uses api.resend.com when sending emails", async () => {
    const origKey = process.env.RESEND_API_KEY;
    const origFetch = globalThis.fetch;
    let calledUrl = null;
    try {
      const { env } = await import("../src/config.js");
      env.RESEND_API_KEY = "re_test_123";
      globalThis.fetch = async (url) => {
        calledUrl = url;
        return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
      };
      const out = await sendEmail({ to: "u@example.com", subject: "Hi", text: "Hello", html: "<p>Hello</p>" });
      assert.equal(calledUrl, "https://api.resend.com/emails");
      assert.equal(out.id, "email_1");
    } finally {
      const { env } = await import("../src/config.js");
      env.RESEND_API_KEY = origKey;
      globalThis.fetch = origFetch;
    }
  });

  it("validates Google OAuth state, claims, and marks Google users verified", async () => {
    const authUrl = getGoogleAuthUrl("state-123", "https://api.example.com/api/v1/auth/google/callback");
    assert.ok(authUrl.includes("redirect_uri=https%3A%2F%2Fapi.example.com%2Fapi%2Fv1%2Fauth%2Fgoogle%2Fcallback"));

    const claims = validateIdTokenClaims({
      iss: "accounts.google.com",
      aud: "test-google-client-id",
      exp: Math.floor(Date.now() / 1000) + 300,
      email_verified: true,
      sub: "google-sub-1",
      email: "GoogleUser@Example.com",
      name: "Google User",
    });
    const gUser = await resolveGoogleUser(claims);
    assert.equal(gUser.email, "googleuser@example.com");
    assert.equal(gUser.emailVerified, true);

    const agent = request.agent(app);
    const start = await agent.get("/api/v1/auth/google");
    assert.equal(start.status, 302);
    assert.ok(getCookie(start, "oauth_state"));

    const badCallback = await agent.get("/api/v1/auth/google/callback?state=wrong&code=abc");
    assert.equal(badCallback.status, 302);
    assert.ok(badCallback.headers.location.includes("/login?error=invalid_state"));
  });

  it("escapes regex metacharacters in findings search and returns 404 for invalid ObjectIds", async () => {
    const agent = request.agent(app);
    const csrf = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    const reg = await agent
      .post("/api/v1/auth/register")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Sec User", email: "sec@example.com", password: "password123" });
    const userId = reg.body.user.id;

    const scan = await Scan.create({
      userId,
      targetType: "env",
      targetLabel: ".env",
      status: "completed",
      phase: "completed",
    });
    await Finding.create({
      scanId: scan._id,
      userId,
      type: "secret",
      severity: "high",
      confidence: "high",
      title: "Secret with (parens) [brackets]",
      description: "Test finding",
      filePath: ".env",
      detector: "test",
    });

    const invalidIdRes = await agent.get("/api/v1/scans/not-an-object-id");
    assert.equal(invalidIdRes.status, 404);

    const searchRes = await agent.get(`/api/v1/scans/${scan._id}/findings?q=${encodeURIComponent("(parens) [")}`);
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.findings.length, 1);
  });

  it("supports scan filtering, summary triage metrics, and bulk finding updates", async () => {
    const agent = request.agent(app);
    const csrf = (await agent.get("/api/v1/auth/csrf")).body.csrfToken;
    const reg = await agent
      .post("/api/v1/auth/register")
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Analyst", email: "analyst@example.com", password: "password123" });
    const userId = reg.body.user.id;
    const regCsrf = reg.body.csrfToken;

    const scan1 = await Scan.create({
      userId,
      targetType: "github",
      targetLabel: "https://github.com/acme/web-app",
      status: "completed",
      phase: "completed",
      counts: { critical: 1, high: 1, medium: 0, low: 0, info: 0, total: 2 },
    });
    await Scan.create({
      userId,
      targetType: "env",
      targetLabel: ".env.prod",
      status: "completed",
      phase: "completed",
      counts: { critical: 0, high: 0, medium: 0, low: 0, info: 0, total: 0 },
    });

    const f1 = await Finding.create({
      scanId: scan1._id,
      userId,
      type: "secret",
      severity: "critical",
      confidence: "high",
      title: "AWS Key",
      description: "Exposed key",
    });
    const f2 = await Finding.create({
      scanId: scan1._id,
      userId,
      type: "dependency",
      severity: "high",
      confidence: "confirmed",
      title: "Vuln package",
      description: "Known CVE",
    });

    const filteredScans = await agent.get("/api/v1/scans?targetType=github&q=web-app");
    assert.equal(filteredScans.status, 200);
    assert.equal(filteredScans.body.scans.length, 1);
    assert.equal(filteredScans.body.scans[0].id, scan1._id.toString());

    const bulkRes = await agent
      .patch(`/api/v1/scans/${scan1._id}/findings`)
      .set("Origin", "http://localhost:5173")
      .set("X-CSRF-Token", regCsrf)
      .send({ ids: [f1._id.toString(), f2._id.toString()], status: "dismissed", dismissedReason: "Test fixture" });
    assert.equal(bulkRes.status, 200);
    assert.equal(bulkRes.body.updatedCount, 2);

    const summaryRes = await agent.get("/api/v1/scans/summary");
    assert.equal(summaryRes.status, 200);
    assert.equal(summaryRes.body.byStatus.dismissed, 2);
    assert.equal(summaryRes.body.openTotals.total, 0);
    assert.equal(summaryRes.body.byType.secret, 1);
    assert.equal(summaryRes.body.byType.dependency, 1);
  });

  it("validates GitHub OAuth URL, verified email selection, state, and user resolution", async () => {
    const authUrl = getGithubAuthUrl("gh-state-123", "https://api.example.com/api/v1/auth/github/callback");
    assert.ok(authUrl.startsWith("https://github.com/login/oauth/authorize?"));
    assert.ok(authUrl.includes("scope=read%3Auser+user%3Aemail"));
    assert.ok(authUrl.includes("redirect_uri=https%3A%2F%2Fapi.example.com%2Fapi%2Fv1%2Fauth%2Fgithub%2Fcallback"));

    assert.equal(
      selectVerifiedGithubEmail([
        { email: "unverified@example.com", primary: true, verified: false },
        { email: "secondary@example.com", primary: false, verified: true },
        { email: "primary@example.com", primary: true, verified: true },
      ]),
      "primary@example.com"
    );
    assert.equal(
      selectVerifiedGithubEmail([{ email: "unverified@example.com", primary: true, verified: false }]),
      null
    );

    const ghUser = await resolveGithubUser({ id: "gh-123", email: "Octo@Example.com", name: "Octo Cat" });
    assert.equal(ghUser.email, "octo@example.com");
    assert.equal(ghUser.githubId, "gh-123");
    assert.equal(ghUser.emailVerified, true);

    const agent = request.agent(app);
    const start = await agent.get("/api/v1/auth/github");
    assert.equal(start.status, 302);
    assert.ok(getCookie(start, "oauth_state"));

    const cancelled = await agent.get("/api/v1/auth/github/callback?error=access_denied");
    assert.equal(cancelled.status, 302);
    assert.ok(cancelled.headers.location.includes("/login?error=github_cancelled"));

    const badState = await agent.get("/api/v1/auth/github/callback?state=wrong&code=abc");
    assert.equal(badState.status, 302);
    assert.ok(badState.headers.location.includes("/login?error=invalid_state"));
  });
});
