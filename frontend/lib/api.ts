import axios, { AxiosHeaders } from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false,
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

export function clearAuthToken() {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem("medintel_token");
    window.localStorage.removeItem("medintel_role");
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
