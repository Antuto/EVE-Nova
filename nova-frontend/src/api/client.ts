import type {
  ApiError,
  MapDetailResponse,
  MapGraphResponse,
  MapsResponse,
  SessionResponse,
  StructuresResponse,
} from "./types";

/**
 * Minimal typed client for the EVE Nova SPA API.
 *
 * All requests are same-origin (`/api/spa/*`): in production Nginx proxies them
 * to the Phoenix backend, and in dev the Vite proxy does the same. The Ueberauth
 * session cookie is therefore sent automatically (SameSite=Lax, same-origin),
 * so no explicit auth header is needed.
 */

const BASE = "/api/spa";

export class ApiRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "same-origin",
    headers: { Accept: "application/json", ...(init?.headers ?? {}) },
    ...init,
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = (await res.json()) as ApiError;
      if (body?.error) message = body.error;
    } catch {
      /* ignore parse errors, keep statusText */
    }
    throw new ApiRequestError(res.status, message);
  }

  return (await res.json()) as T;
}

export const api = {
  /** Whoami — throws ApiRequestError(401) when not authenticated. */
  session: () => request<SessionResponse>("/session"),

  /** Maps available to the current user. */
  maps: () => request<MapsResponse>("/maps"),

  /** A single map + the user's permission mask on it. */
  map: (slug: string) => request<MapDetailResponse>(`/maps/${encodeURIComponent(slug)}`),

  /** Systems + connections for a map (the map-rendering payload). */
  mapGraph: (slug: string) => request<MapGraphResponse>(`/maps/${encodeURIComponent(slug)}/graph`),

  /** Structures across all the user's maps (+ the map list for names). */
  structures: () => request<StructuresResponse>("/structures"),
};

/** Where the SPA sends the browser to start EVE SSO. Nginx proxies /auth to the backend. */
export const EVE_LOGIN_URL = "/auth/eve";