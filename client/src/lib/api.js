export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

let cachedCsrfToken = null;
let refreshPromise = null;

export function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length >= 2) return parts.pop().split(";").shift();
  return null;
}

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function parseResponse(res) {
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return data;
}

function apiUrl(path) {
  return API_BASE ? `${API_BASE}${path}` : path;
}

async function ensureCsrfToken(forceFetch = false) {
  if (!forceFetch) {
    if (cachedCsrfToken) return cachedCsrfToken;
    const fromCookie = getCookie("XSRF-TOKEN");
    if (fromCookie) {
      cachedCsrfToken = fromCookie;
      return fromCookie;
    }
  }
  const csrfRes = await fetch(apiUrl("/api/v1/auth/csrf"), {
    credentials: "include",
    cache: "no-store",
  });
  const csrfData = await parseResponse(csrfRes);
  if (csrfData?.csrfToken) cachedCsrfToken = csrfData.csrfToken;
  else cachedCsrfToken = getCookie("XSRF-TOKEN");
  return cachedCsrfToken;
}

async function attemptSessionRefresh() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const csrf = await ensureCsrfToken();
      const headers = { Accept: "application/json" };
      if (csrf) headers["X-CSRF-Token"] = csrf;
      const res = await fetch(apiUrl("/api/v1/auth/refresh"), {
        method: "POST",
        credentials: "include",
        headers,
      });
      if (!res.ok) return false;
      const data = await parseResponse(res);
      if (data?.csrfToken) cachedCsrfToken = data.csrfToken;
      return true;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

const SKIP_REFRESH_PATHS = new Set([
  "/api/v1/auth/login",
  "/api/v1/auth/register",
  "/api/v1/auth/refresh",
  "/api/v1/auth/logout",
  "/api/v1/auth/logout-all",
  "/api/v1/auth/csrf",
]);

export async function apiFetch(path, options = {}, _retried = false) {
  const {
    method = "GET",
    body,
    headers = {},
    isForm = false,
    ...rest
  } = options;

  const upperMethod = method.toUpperCase();
  const finalHeaders = { ...headers };
  if (!isForm) {
    finalHeaders["Accept"] = "application/json";
  }
  if (body && !isForm) {
    finalHeaders["Content-Type"] = "application/json";
  }
  // CSRF for state-changing requests (supports both same-origin cookie and cross-origin header caching)
  if (!["GET", "HEAD", "OPTIONS"].includes(upperMethod)) {
    const csrf = await ensureCsrfToken();
    if (csrf) finalHeaders["X-CSRF-Token"] = csrf;
  }

  const res = await fetch(apiUrl(path), {
    method,
    credentials: "include",
    headers: finalHeaders,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    ...rest,
  });

  if (res.status === 401 && !_retried && !SKIP_REFRESH_PATHS.has(path)) {
    const refreshed = await attemptSessionRefresh().catch(() => false);
    if (refreshed) {
      return apiFetch(path, options, true);
    }
  }

  if (res.status === 204) {
    if (path === "/api/v1/auth/logout" || path === "/api/v1/auth/logout-all") {
      cachedCsrfToken = null;
    }
    return null;
  }

  const data = await parseResponse(res);
  if (data?.csrfToken) cachedCsrfToken = data.csrfToken;

  if (!res.ok) {
    const err = typeof data === "object" && data ? (data.error || {}) : {};
    // If CSRF cookie rotated/expired, refresh token once and retry state-changing call
    if (res.status === 403 && (err.code === "csrf_missing" || err.code === "csrf_invalid") && !_retried) {
      await ensureCsrfToken(true);
      return apiFetch(path, options, true);
    }
    const fallbackMsg = typeof data === "string"
      ? `API request failed (HTTP ${res.status})`
      : "Request failed";
    throw new ApiError(err.message || fallbackMsg, res.status, err.code, err.details);
  }
  return data;
}

export const api = {
  csrf: () => apiFetch("/api/v1/auth/csrf"),
  me: () => apiFetch("/api/v1/auth/me"),
  login: (payload) => apiFetch("/api/v1/auth/login", { method: "POST", body: payload }),
  requestPasswordReset: (payload) => apiFetch("/api/v1/auth/password/forgot", { method: "POST", body: payload }),
  resetPassword: (payload) => apiFetch("/api/v1/auth/password/reset", { method: "POST", body: payload }),
  requestEmailVerification: (payload) => apiFetch("/api/v1/auth/email/request", { method: "POST", body: payload }),
  verifyEmailVerification: (payload) => apiFetch("/api/v1/auth/email/verify", { method: "POST", body: payload }),
  register: (payload) => apiFetch("/api/v1/auth/register", { method: "POST", body: payload }),
  logout: () => apiFetch("/api/v1/auth/logout", { method: "POST" }),
  logoutAll: () => apiFetch("/api/v1/auth/logout-all", { method: "POST" }),
  refresh: () => apiFetch("/api/v1/auth/refresh", { method: "POST" }),
  getSettings: () => apiFetch("/api/v1/settings"),
  updateSettings: (payload) => apiFetch("/api/v1/settings", { method: "PATCH", body: payload }),
  deleteAllScans: () => apiFetch("/api/v1/settings/scans", { method: "DELETE" }),
  deleteAccount: () => apiFetch("/api/v1/settings/account", { method: "DELETE" }),
  getScanSummary: () => apiFetch("/api/v1/scans/summary"),
  listScans: (params = {}) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v != null && v !== "") sp.set(k, v); });
    const qs = sp.toString();
    return apiFetch(`/api/v1/scans${qs ? `?${qs}` : ""}`);
  },
  getScan: (id) => apiFetch(`/api/v1/scans/${id}`),
  getFindings: (id, params = {}) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v != null && v !== "") sp.set(k, v); });
    const qs = sp.toString();
    return apiFetch(`/api/v1/scans/${id}/findings${qs ? `?${qs}` : ""}`);
  },
  createScan: (formData) => apiFetch("/api/v1/scans", { method: "POST", body: formData, isForm: true }),
  cancelScan: (id) => apiFetch(`/api/v1/scans/${id}/cancel`, { method: "POST" }),
  deleteScan: (id) => apiFetch(`/api/v1/scans/${id}`, { method: "DELETE" }),
  bulkUpdateFindings: (scanId, payload) => apiFetch(`/api/v1/scans/${scanId}/findings`, { method: "PATCH", body: payload }),
  updateFinding: (scanId, findingId, payload) => apiFetch(`/api/v1/scans/${scanId}/findings/${findingId}`, { method: "PATCH", body: payload }),
  exportJsonUrl: (id) => apiUrl(`/api/v1/reports/${id}/export.json`),
  exportPdfUrl: (id) => apiUrl(`/api/v1/reports/${id}/export.pdf`),
};
