import { createContext, useContext } from "react";
import type { SessionResponse } from "@/api/types";

/**
 * The resolved app session, provided at the root (App.tsx). Lets deep components
 * (e.g. the map detail panel showing tracked characters) read the session without
 * re-fetching — and makes demo mode transparent (the mock session flows through here).
 */
export const SessionContext = createContext<SessionResponse | null>(null);

export function useAppSession(): SessionResponse | null {
  return useContext(SessionContext);
}