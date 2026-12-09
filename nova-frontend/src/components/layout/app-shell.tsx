import { NavLink, Outlet } from "react-router-dom";
import { Map, Building2, Users, Settings, Route as RouteIcon, LogOut, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SessionResponse } from "@/api/types";
import { exitDemoMode, isDemoMode } from "@/demo/mode";

interface AppShellProps {
  session: SessionResponse;
}

const navItems = [
  { to: "/", label: "Maps", icon: Map, end: true },
  { to: "/structures", label: "Structures", icon: Building2 },
  { to: "/characters", label: "Characters", icon: Users },
  { to: "/routes", label: "Jump Routes", icon: RouteIcon },
  { to: "/settings", label: "Settings", icon: Settings },
];

/** Persistent app frame: left sidebar navigation + scrollable content outlet. */
export function AppShell({ session }: AppShellProps) {
  const { user } = session;
  const primaryCharacter = user.characters[0];

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-nova-border bg-nova-surface">
        <div className="flex h-14 items-center gap-2 border-b border-nova-border px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-nova-accent text-sm font-bold text-white">
            N
          </div>
          <span className="text-sm font-semibold tracking-tight">EVE Nova</span>
        </div>

        <nav className="flex-1 space-y-1 p-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-nova-surface-2 text-nova-text"
                    : "text-nova-muted hover:bg-nova-surface-2 hover:text-nova-text"
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User footer */}
        <div className="border-t border-nova-border p-3">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-nova-surface-2 text-xs font-medium">
              {primaryCharacter?.name?.[0]?.toUpperCase() ?? "?"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {primaryCharacter?.name ?? "Unknown"}
              </p>
              <p className="truncate text-xs text-nova-muted">
                {primaryCharacter?.corporation_name ?? "—"}
              </p>
            </div>
          </div>
          {isDemoMode() ? (
            <button
              onClick={() => {
                exitDemoMode();
                window.location.reload();
              }}
              className="flex items-center gap-2 rounded-md px-3 py-1.5 text-xs text-nova-muted transition-colors hover:bg-nova-surface-2 hover:text-nova-warning"
              title="Leave demo mode (sample data)"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Exit demo
            </button>
          ) : (
            <a
              href="/auth/signout"
              className="flex items-center gap-2 rounded-md px-3 py-1.5 text-xs text-nova-muted transition-colors hover:bg-nova-surface-2 hover:text-nova-danger"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </a>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}