import { useQuery } from "@tanstack/react-query";
import { api, ApiRequestError } from "@/api/client";
import type { SessionResponse } from "@/api/types";

export type SessionState =
  | { status: "loading" }
  | { status: "authenticated"; data: SessionResponse }
  | { status: "anonymous" }
  | { status: "error"; message: string };

/**
 * Resolves the current browser session via `GET /api/spa/session`.
 * A 401 is treated as "anonymous" (not an error) so the app can show the login
 * screen instead of crashing.
 */
export function useSession() {
  const query = useQuery({
    queryKey: ["session"],
    queryFn: api.session,
    retry: (failureCount, error) => {
      // Don't retry on 401 — it's a definitive "not logged in".
      if (error instanceof ApiRequestError && error.status === 401) return false;
      return failureCount < 2;
    },
    staleTime: 60_000,
  });

  if (query.isLoading) return { status: "loading" } as SessionState;

  if (query.isSuccess) {
    return { status: "authenticated", data: query.data } as SessionState;
  }

  if (query.error instanceof ApiRequestError && query.error.status === 401) {
    return { status: "anonymous" } as SessionState;
  }

  return {
    status: "error",
    message: query.error?.message ?? "Unknown error",
  } as SessionState;
}