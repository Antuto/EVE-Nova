import { Navigate, Route, Routes } from "react-router-dom";
import { useSession } from "@/hooks/use-session";
import { AppShell } from "@/components/layout/app-shell";
import { LoginScreen } from "@/components/login-screen";
import { Home } from "@/routes/home";
import { MapPage } from "@/routes/map";

/**
 * Root component: resolves the browser session and gates the app.
 * - loading  → centered spinner
 * - anonymous → login screen
 * - error    → error message
 * - authenticated → app shell with nested routes
 */
export default function App() {
  const session = useSession();

  if (session.status === "loading") {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-nova-border border-t-nova-accent" />
      </div>
    );
  }

  if (session.status === "anonymous") {
    return <LoginScreen />;
  }

  if (session.status === "error") {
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

  return (
    <Routes>
      <Route element={<AppShell session={session.data} />}>
        <Route index element={<Home />} />
        <Route path="map/:slug" element={<MapPage />} />
        {/* Legacy LiveView paths (e.g. /characters after SSO) fall back to home. */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}