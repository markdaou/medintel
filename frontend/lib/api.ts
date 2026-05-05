import axios, { AxiosHeaders } from "axios";

/**
 * Next.js serves the UI (e.g. :3000); appointment/auth/cases data live in FastAPI, reached via same-origin
 * `/api/v1` → `next.config.mjs` rewrites to `BACKEND_INTERNAL_URL` (default :8000). No UI design change—only
 * how the browser reaches that server (avoids CORS / cross-host issues vs calling :8000 directly).
 */
function resolvePublicApiBase(): string {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, "") || "";
  if (!raw || raw.startsWith("/")) return raw || "/api/v1";
  try {
    const u = new URL(raw);
    const loopback = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    const pathOk = u.pathname.replace(/\/$/, "") === "/api/v1";
    const port = u.port || (u.protocol === "https:" ? "443" : "80");
    // Typical local FastAPI: treat as same-origin proxy target so the browser never talks to :8000 directly
    if (loopback && pathOk && (port === "8000" || port === "80" || port === "443")) {
      return "/api/v1";
    }
  } catch {
    /* ignore invalid URLs */
  }
  return raw;
}

const API_BASE_URL = resolvePublicApiBase();

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false,
  timeout: 25_000,
});

export type UserMe = {
  id: number;
  email: string;
  full_name: string;
  role: "doctor" | "patient";
  is_active: boolean;
};

apiClient.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem("medintel_token");
    if (token) {
      if (!config.headers) {
        config.headers = new AxiosHeaders();
      }
      if (config.headers instanceof AxiosHeaders) {
        config.headers.set("Authorization", `Bearer ${token}`);
      } else {
        (config.headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
      }
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (typeof window !== "undefined" && err?.response?.status === 401) {
      const p = window.location.pathname;
      if (p.startsWith("/patient") || p.startsWith("/doctor")) {
        clearAuthToken();
        window.location.assign("/auth/login");
      }
    }
    return Promise.reject(err);
  },
);

const AUTH_CHANGE_EVENT = "medintel-auth-change";

function notifyAuthListeners() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function clearAuthToken() {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem("medintel_token");
    window.localStorage.removeItem("medintel_role");
    notifyAuthListeners();
  }
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("medintel_token");
}

export function setAuthToken(token: string, role: "doctor" | "patient") {
  if (typeof window !== "undefined") {
    window.localStorage.setItem("medintel_token", token);
    window.localStorage.setItem("medintel_role", role);
    notifyAuthListeners();
  }
}

export function getCurrentRole(): "doctor" | "patient" | null {
  if (typeof window === "undefined") return null;
  const role = window.localStorage.getItem("medintel_role");
  if (role === "doctor" || role === "patient") return role;
  return null;
}

/**
 * Validates the JWT with GET /auth/me and ensures the server role matches the portal.
 */

/** Human-readable message from FastAPI / Axios errors (handles 422 validation arrays). */
export function formatApiError(err: unknown): string {
  const ax = err as {
    message?: string;
    code?: string;
    response?: { status?: number; data?: { detail?: unknown } };
  };
  const st = ax?.response?.status;
  const detail = ax?.response?.data?.detail;
  // Always prefer API/Next body detail when present (502/503 from FastAPI include a real message)
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const parts = detail.map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object" && "msg" in item) return String((item as { msg: string }).msg);
      return "";
    });
    const joined = parts.filter(Boolean).join(" ");
    if (joined) return joined;
  }
  if (detail && typeof detail === "object") {
    const msg = (detail as { message?: string }).message;
    if (typeof msg === "string" && msg) return msg;
  }
  const noResponse = ax?.response === undefined;
  const networkish =
    ax?.code === "ERR_NETWORK" ||
    ax?.message === "Network Error" ||
    (noResponse && typeof ax?.message === "string" && ax.message.toLowerCase().includes("network"));
  if (networkish) {
    return (
      "Network error — could not reach the API. Start the FastAPI backend and keep the Next.js app running; " +
      "the browser uses same-origin /api/v1 (proxied to BACKEND_INTERNAL_URL, default http://127.0.0.1:8000). " +
      "If the app is not on localhost, use http (not https) for local HTTP APIs."
    );
  }
  if (st === 502 || st === 503 || st === 504) {
    return (
      "The Next.js server could not reach the FastAPI backend (bad gateway). Start uvicorn on port 8000 " +
      "(from the backend folder), or set BACKEND_INTERNAL_URL if the API uses another host/port."
    );
  }
  if (typeof ax.message === "string" && ax.message && !ax.message.startsWith("Request failed")) return ax.message;
  const st2 = ax?.response?.status;
  return st2 ? `Request failed (${st2})` : "Something went wrong.";
}

export async function bootstrapSession(expectedRole: "doctor" | "patient"): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const token = window.localStorage.getItem("medintel_token");
  if (!token) return false;
  try {
    const { data } = await apiClient.get<UserMe>("/auth/me");
    const stored = getCurrentRole();
    if (data.role !== expectedRole || stored !== expectedRole) {
      clearAuthToken();
      return false;
    }
    return true;
  } catch {
    clearAuthToken();
    return false;
  }
}
