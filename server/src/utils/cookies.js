import { env } from "../config.js";

const isProd = env.NODE_ENV === "production";

export function cookieOptions({ httpOnly, maxAgeMs }) {
  const opts = {
    httpOnly,
    secure: env.COOKIE_SECURE || isProd,
    sameSite: env.COOKIE_SAMESITE,
    path: "/",
    ...(maxAgeMs ? { maxAge: maxAgeMs } : {}),
  };
  if (env.COOKIE_DOMAIN) opts.domain = env.COOKIE_DOMAIN;
  return opts;
}

export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";
export const CSRF_COOKIE = "XSRF-TOKEN";

export function setAuthCookies(res, { accessToken, refreshToken, csrfToken }) {
  res.cookie(ACCESS_COOKIE, accessToken, cookieOptions({ httpOnly: true, maxAgeMs: 15 * 60 * 1000 }));
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions({ httpOnly: true, maxAgeMs: 7 * 24 * 60 * 60 * 1000 }));
  // readable by client for double-submit
  res.cookie(CSRF_COOKIE, csrfToken, cookieOptions({ httpOnly: false, maxAgeMs: 2 * 60 * 60 * 1000 }));
}

export function clearAuthCookies(res) {
  const base = cookieOptions({ httpOnly: true });
  res.clearCookie(ACCESS_COOKIE, base);
  res.clearCookie(REFRESH_COOKIE, base);
  res.clearCookie(CSRF_COOKIE, { ...base, httpOnly: false });
}
