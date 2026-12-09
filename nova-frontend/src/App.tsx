import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useSession } from "@/hooks/use-session";
import { SessionContext } from "@/hooks/session-context";
import { AppShell } from "@/components/layout/app-shell";
import { LoginScreen } from "@/components/login-screen";
import { Home } from "@/routes/home";
import { MapPage } from "@/routes/map";
import { StructuresPage } from "@/routes/structures";
import { CharactersPage } from "@/routes/characters";
import { mockSession } from "@/demo/mock-session";
import { isDemoMode, rememberDemoMode } from "@/demo/mode";

/**
 * Root component: resolves the browser session and gates the app.
 * - loading  → centered spinner
 * - anonymous → login screen
 * - error    → error message
 * - authenticated → app shell with nested routes
 *
 * Dev-only demo mode (`?demo=1` in `npm run dev`) substitutes a mock session so
 * the UI can be previewed without a backend or EVE SSO.
 */
export default function App() {
  const session = useSession();
  const demo = isDemoMode();

  // Persist `?demo=1` so client-side navigation keeps demo mode alive.
  useEffect(() => {
    if (demo) rememberDemoMode();
  }, [demo]);

  if (session.status === "loading" && !demo) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-nova-border border-t-nova-accent" />
      </div>
    );
  }

  if (session.status === "anonymous" && !demo) {
    return <LoginScreen />;
  }

  if (session.status === "error" && !demo) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="text-center">
          <p className="text-sm text-nova-danger">Something went wrong: {session.message}</p>
          {import.meta.env.DEV && (
            <p className="mt-2 text-xs text-nova-muted">
              Dev server proxies /api to localhost:8000 — start the backend or use demo mode.
            </p>
          )}
          <div className="mt-3 flex items-center justify-center gap-4">
            <button
              onClick={() => window.location.reload()}
              className="text-sm text-nova-accent hover:underline"
            >
              Retry
            </button>
            {import.meta.env.DEV && (
              <button
                onClick={() => {
                  rememberDemoMode();
                  window.location.reload();
                }}
                className="text-sm text-nova-accent hover:underline"
              >
                Open demo mode
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const sessionData = demo ? mockSession : session.status === "authenticated" ? session.data : null;
  if (!sessionData) return null;

  return (
    <SessionContext.Provider value={sessionData}>
      <Routes>
        <Route element={<AppShell session={sessionData} />}>
          <Route index element={<Home />} />
          <Route path="map/:slug" element={<MapPage />} />
          <Route path="structures" element={<StructuresPage />} />
          <Route path="characters" element={<CharactersPage />} />
          {/* Legacy LiveView paths (e.g. /characters after SSO) fall back to home. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </SessionContext.Provider>
  );
}