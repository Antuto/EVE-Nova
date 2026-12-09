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
import { isDemoMode } from "@/demo/mode";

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
          <button
            onClick={() => window.location.reload()}
            className="mt-3 text-sm text-nova-accent hover:underline"
          >
            Retry
          </button>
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