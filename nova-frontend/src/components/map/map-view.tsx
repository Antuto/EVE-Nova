import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { MapCanvas } from "./map-canvas";
import { SystemDetailPanel } from "./system-detail-panel";
import type { MapGraphResponse } from "@/api/types";
import { useAppSession } from "@/hooks/session-context";
import type { StreamStatus } from "@/hooks/use-event-stream";
import { CLASS_INFO, getSystemColor } from "@/lib/map-classes";
import { cn } from "@/lib/utils";

interface MapViewProps {
  graph: MapGraphResponse;
  /** Live SSE connection status (Phase 6); hidden when `disabled` (demo). */
  liveStatus?: StreamStatus;
}

/**
 * Full map page: toolbar (search + class filters + legend), the react-flow canvas
 * and the system detail panel. All state (selection, filters, search) lives here;
 * `MapCanvas` stays a pure renderer.
 */
export function MapView({ graph, liveStatus }: MapViewProps) {
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);
  const [activeClasses, setActiveClasses] = useState<Set<number> | null>(null);
  const [search, setSearch] = useState("");

  const session = useAppSession();
  const characters = session?.user.characters ?? [];

  // Classes present on the map (for filter chips), ordered C1→C6 then specials.
  const presentClasses = useMemo(() => {
    const ids = new Set<number>();
    for (const s of graph.systems) {
      if (s.system_class != null) ids.add(s.system_class);
    }
    const order = [1, 2, 3, 4, 5, 6, 13, 12, 25, 10100, 7, 8, 9];
    return order.filter((c) => ids.has(c));
  }, [graph.systems]);

  const hiddenSolarSystemIds = useMemo(() => {
    if (!activeClasses) return new Set<number>();
    const hidden = new Set<number>();
    for (const s of graph.systems) {
      if (s.system_class == null || !activeClasses.has(s.system_class)) {
        hidden.add(s.solar_system_id);
      }
    }
    return hidden;
  }, [graph.systems, activeClasses]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return graph.systems
      .filter(
        (s) =>
          (s.name ?? s.solar_system_name ?? "").toLowerCase().includes(q) ||
          String(s.solar_system_id).includes(q),
      )
      .slice(0, 8);
  }, [graph.systems, search]);

  function toggleClass(cls: number) {
    setActiveClasses((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(cls)) next.delete(cls);
      else next.add(cls);
      // Toggling everything back on == no filter.
      return next.size === presentClasses.length ? null : next;
    });
  }

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-nova-border bg-nova-surface px-4 py-2.5">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold">{graph.map.name}</h1>
          <p className="text-xs text-nova-muted">
            {graph.systems.length} systems · {graph.connections.length} connections
          </p>
        </div>

        {/* Search */}
        <div className="relative ml-auto w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-nova-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search systems…"
            className="w-full rounded-md border border-nova-border bg-nova-bg py-1.5 pl-8 pr-2 text-sm outline-none placeholder:text-nova-muted focus:border-nova-accent"
          />
          {searchResults.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-nova-border bg-nova-surface shadow-lg">
              {searchResults.map((s) => (
                <li key={s.id}>
                  <button
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-nova-surface-2"
                    onClick={() => {
                      setSelectedSystemId(s.id);
                      setSearch("");
                    }}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: getSystemColor(s.system_class, s.security) }}
                    />
                    <span className="truncate">{s.name ?? s.solar_system_name ?? `#${s.solar_system_id}`}</span>
                    <span className="ml-auto font-mono text-xs text-nova-muted">#{s.solar_system_id}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Live indicator (Phase 6) */}
        {liveStatus && liveStatus !== "disabled" && (
          <span
            className="flex items-center gap-1.5 text-xs text-nova-muted"
            title={
              liveStatus === "connected"
                ? "Live event stream connected"
                : liveStatus === "connecting"
                  ? "Connecting to live event stream…"
                  : "Live event stream disconnected — retrying"
            }
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                liveStatus === "connected" && "bg-green-400",
                liveStatus === "connecting" && "animate-pulse bg-yellow-400",
                liveStatus === "disconnected" && "bg-nova-muted",
              )}
            />
            {liveStatus === "connected" ? "Live" : liveStatus === "connecting" ? "Connecting…" : "Offline"}
          </span>
        )}

        {/* Class filter chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {presentClasses.map((cls) => {
            const info = CLASS_INFO[cls];
            if (!info) return null;
            const active = activeClasses == null || activeClasses.has(cls);
            return (
              <button
                key={cls}
                onClick={() => toggleClass(cls)}
                title={info.title}
                className={cn(
                  "rounded-md border px-2 py-1 text-xs font-semibold transition-opacity",
                  active ? "opacity-100" : "opacity-35",
                )}
                style={{
                  borderColor: `${info.color}66`,
                  backgroundColor: `${info.color}1a`,
                  color: info.color,
                }}
              >
                {info.short}
              </button>
            );
          })}
        </div>
      </div>

      {/* Canvas + detail panel */}
      <div className="relative flex min-h-0 flex-1">
        <div className="min-w-0 flex-1">
          <MapCanvas
            graph={graph}
            selectedSystemId={selectedSystemId}
            onSelectSystem={setSelectedSystemId}
            hiddenSolarSystemIds={hiddenSolarSystemIds}
          />
        </div>
        {selectedSystemId && (
          <div className="absolute inset-y-0 right-0 z-10">
            <SystemDetailPanel
              graph={graph}
              systemId={selectedSystemId}
              characters={characters}
              onClose={() => setSelectedSystemId(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}