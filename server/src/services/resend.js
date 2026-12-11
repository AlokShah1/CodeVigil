import { env } from "../config.js";

export function isResendTestMode() {
  return !!env.RESEND_TEST_MODE;
}

export function getResendTestRecipient() {
  return env.RESEND_TEST_EMAIL || null;
}

export async function sendEmail({ to, subject, text, html }) {
  if (!env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is not configured");
  }
  if (isResendTestMode()) {
    // Test mode: restrict delivery to the configured test recipient and use Resend's test sender.
    if (!to || to !== getResendTestRecipient()) {
      throw new Error("Email delivery is restricted to the test recipient in test mode");
    }
    const res = await fetch("https://api.resend.dev/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.RESEND_API_KEY}` },
      body: JSON.stringify({ from: env.RESEND_FROM_EMAIL || "onboarding@resend.dev", to: [to], subject, text, html }),
    });
    if (!res.ok) throw new Error(`Resend request failed: ${res.status}`);
    return { id: "test" };
  }
  const res = await fetch("https://api.resend.dev/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: env.RESEND_FROM_EMAIL || "onboarding@resend.dev", to: [to], subject, text, html }),
  });
  if (!res.ok) throw new Error(`Resend request failed: ${res.status}`);
  const data = await res.json().catch(() => ({}));
  return data;
}
