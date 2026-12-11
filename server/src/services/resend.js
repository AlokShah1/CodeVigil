import { env } from "../config.js";

export function isResendTestMode() {
  return !!env.RESEND_TEST_MODE;
}

export function getResendTestRecipient() {
  return env.RESEND_TEST_EMAIL || null;
}

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

export async function sendEmail({ to, subject, text, html }) {
  if (!env.RESEND_API_KEY) {
    throw new Error("resend_not_configured");
  }
  if (isResendTestMode() && (!to || to !== getResendTestRecipient())) {
    throw new Error("test_mode_email_restricted");
  }
  const res = await fetch(RESEND_EMAILS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: env.RESEND_FROM_EMAIL || "onboarding@resend.dev", to: [to], subject, text, html }),
  });
  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    const err = new Error(`Resend request failed: ${res.status}${bodyText ? ` ${bodyText.slice(0, 200)}` : ""}`);
    err.code = "email_delivery_failed";
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  return data;
}
