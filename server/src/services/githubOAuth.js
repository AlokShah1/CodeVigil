import { env } from "../config.js";
import { httpError } from "../middleware/errors.js";
import { resolveOAuthCallbackUrl, resolveProviderUser } from "./oauthShared.js";

const GITHUB_AUTH_URL = "https://github.com/login/oauth/authorize";
const GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_USER_URL = "https://api.github.com/user";
const GITHUB_EMAILS_URL = "https://api.github.com/user/emails";

export function requireGithubConfig() {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    throw httpError(503, "github_auth_unavailable", "GitHub sign-in is not configured");
  }
}

export function resolveGithubCallbackUrl(req) {
  return resolveOAuthCallbackUrl(env.GITHUB_CALLBACK_URL, "/api/v1/auth/github/callback", req);
}

export function getGithubAuthUrl(state, redirectUri) {
  requireGithubConfig();
  const callbackUrl = redirectUri || resolveGithubCallbackUrl();
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: callbackUrl,
    scope: "read:user user:email",
    state,
  });
  return `${GITHUB_AUTH_URL}?${params.toString()}`;
}

export async function exchangeGithubCodeForToken(code, redirectUri) {
  requireGithubConfig();
  const res = await fetch(GITHUB_TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": env.GITHUB_USER_AGENT,
    },
    body: new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: redirectUri,
    }),
  });
  if (!res.ok) throw httpError(401, "token_exchange_failed", "Failed to exchange GitHub authorization code");
  const data = await res.json();
  if (!data?.access_token) {
    throw httpError(401, "token_exchange_failed", "Missing GitHub access token");
  }
  return data.access_token;
}

export function selectVerifiedGithubEmail(emails) {
  if (!Array.isArray(emails)) return null;
  const primaryVerified = emails.find((e) => e && e.primary === true && e.verified === true && typeof e.email === "string");
  if (primaryVerified) return primaryVerified.email;
  const anyVerified = emails.find((e) => e && e.verified === true && typeof e.email === "string");
  return anyVerified ? anyVerified.email : null;
}

export async function fetchGithubProfile(accessToken) {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "User-Agent": env.GITHUB_USER_AGENT,
  };
  const [userRes, emailsRes] = await Promise.all([
    fetch(GITHUB_USER_URL, { headers }),
    fetch(GITHUB_EMAILS_URL, { headers }),
  ]);
  if (!userRes.ok) throw httpError(401, "github_auth_failed", "Failed to fetch GitHub user profile");
  const profile = await userRes.json();
  if (!profile?.id) throw httpError(401, "missing_claims", "Missing GitHub user identifier");

  let email = null;
  if (emailsRes.ok) {
    const emails = await emailsRes.json();
    email = selectVerifiedGithubEmail(emails);
  }
  if (!email) {
    throw httpError(401, "email_not_verified", "Your GitHub account needs a verified email address");
  }

  return {
    id: String(profile.id),
    email: email.toLowerCase(),
    name: profile.name || profile.login || email,
  };
}

export async function resolveGithubUser(profile) {
  return resolveProviderUser({
    providerField: "githubId",
    providerId: profile.id,
    email: profile.email,
    name: profile.name,
  });
}
