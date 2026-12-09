/**
 * Dev-only demo mode: `npm run dev` + `?demo=1` in the URL renders the app with a
 * mock session and a sample wormhole graph, no backend/EVE SSO required.
 *
 * Gated behind `import.meta.env.DEV`, so production builds can never enter demo
 * mode even if the query param is present.
 */
export function isDemoMode(): boolean {
  return (
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get("demo") === "1"
  );
}