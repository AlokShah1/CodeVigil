export const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

export function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(";").shift();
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

export async function apiFetch(path, options = {}) {
  const {
    method = "GET",
    body,
    headers = {},
    isForm = false,
    ...rest
  } = options;

  const finalHeaders = { ...headers };
  if (!isForm) {
    finalHeaders["Accept"] = "application/json";
  }
  if (body && !isForm) {
    finalHeaders["Content-Type"] = "application/json";
  }
  // CSRF for state-changing
  if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
    // ensure we have a token; bootstrap if missing
    let csrf = getCookie("XSRF-TOKEN");
    if (!csrf) {
      await fetch("/api/v1/auth/csrf", { credentials: "include" });
      csrf = getCookie("XSRF-TOKEN");
    }
    if (csrf) finalHeaders["X-CSRF-Token"] = csrf;
  }

  const res = await fetch(path, {
    method,
    credentials: "include",
    headers: finalHeaders,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    ...rest,
  });

  if (res.status === 204) return null;
  const data = await parseResponse(res);

  if (!res.ok) {
    const err = data?.error || {};
    throw new ApiError(err.message || "Request failed", res.status, err.code, err.details);
  }
  return data;
}

export const api = {
  csrf: () => apiFetch("/api/v1/auth/csrf"),
  me: () => apiFetch("/api/v1/auth/me"),
  login: (payload) => apiFetch("/api/v1/auth/login", { method: "POST", body: payload }),
  requestPasswordReset: (payload) => apiFetch("/api/v1/auth/password/forgot", { method: "POST", body: payload }),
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
  updateFinding: (scanId, findingId, payload) => apiFetch(`/api/v1/scans/${scanId}/findings/${findingId}`, { method: "PATCH", body: payload }),
  exportJsonUrl: (id) => `/api/v1/reports/${id}/export.json`,
  exportPdfUrl: (id) => `/api/v1/reports/${id}/export.pdf`,
};
