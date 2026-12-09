/**
 * Dev-only demo mode: `npm run dev` + `?demo=1` in the URL renders the app with a
 * mock session and a sample wormhole graph, no backend/EVE SSO required.
 *
 * Gated behind `import.meta.env.DEV`, so production builds can never enter demo
 * mode even if the query param is present.
 *
 * The `?demo=1` param only exists on the first URL; client-side navigation would
 * drop it and kick the user back to the (unreachable-in-dev) backend. So once the
 * param is seen we remember the choice in localStorage until an explicit exit.
 */

const DEMO_FLAG = "nova-demo";

export function isDemoMode(): boolean {
  if (!import.meta.env.DEV) return false;
  if (new URLSearchParams(window.location.search).get("demo") === "1") return true;
  try {
    return localStorage.getItem(DEMO_FLAG) === "1";
  } catch {
    return false;
  }
}

/** Persist demo mode so it survives client-side navigation. */
export function rememberDemoMode(): void {
  if (!import.meta.env.DEV) return;
  try {
    localStorage.setItem(DEMO_FLAG, "1");
  } catch {
    // private mode etc. — demo still works via the query param alone.
  }
}

/** Leave demo mode (clears the persisted flag). */
export function exitDemoMode(): void {
  if (!import.meta.env.DEV) return;
  try {
    localStorage.removeItem(DEMO_FLAG);
  } catch {
    // ignore
  }
}