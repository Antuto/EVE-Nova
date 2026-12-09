import { useCallback, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { MapView } from "@/components/map/map-view";
import { ToastStack, type Toast } from "@/components/map/toast-stack";
import { useEventStream, type MapEvent } from "@/hooks/use-event-stream";
import { demoGraph } from "@/demo/data";
import { isDemoMode } from "@/demo/mode";

/** Event types worth a toast; the rest just silently refresh the graph. */
const NOTIFY_TYPES = new Set([
  "add_system",
  "deleted_system",
  "system_renamed",
  "connection_added",
  "connection_removed",
  "connection_updated",
  "character_added",
  "character_removed",
  "signature_added",
  "signature_removed",
  "map_kill",
]);

function describeEvent(e: MapEvent): string {
  const p = (e.payload ?? {}) as Record<string, unknown>;
  const name = (p.name ??
    p.system_name ??
    p.solar_system_name ??
    p.character_name ??
    p.signature_name) as string | undefined;
  const base = e.type.replace(/_/g, " ");
  return name ? `${base}: ${name}` : base;
}

/**
 * Map view — the interactive wormhole-first canvas (Phase 5) + live SSE updates
 * (Phase 6).
 *
 * In dev demo mode (`?demo=1`) it renders a sample wormhole chain instead of
 * hitting the API, so the canvas can be previewed without a backend or EVE SSO.
 */
export function MapPage() {
  const { slug } = useParams<{ slug: string }>();
  const demo = isDemoMode();
  const queryClient = useQueryClient();

  const graphQuery = useQuery({
    queryKey: ["map-graph", slug],
    queryFn: () => api.mapGraph(slug!),
    enabled: Boolean(slug) && !demo,
  });

  // --- live events (Phase 6) ---
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const handleEvent = useCallback(
    (e: MapEvent) => {
      // Any event means the graph changed — refetch it.
      queryClient.invalidateQueries({ queryKey: ["map-graph", slug] });

      if (NOTIFY_TYPES.has(e.type)) {
        const id = ++toastId.current;
        setToasts((t) => [...t.slice(-4), { id, text: describeEvent(e) }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
      }
    },
    [queryClient, slug],
  );

  const liveStatus = useEventStream(demo ? undefined : slug, handleEvent);

  if (demo) {
    return (
      <>
        <MapView graph={demoGraph} liveStatus={liveStatus} />
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
      </>
    );
  }

  if (graphQuery.isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-nova-muted">Loading map…</p>
      </div>
    );
  }

  if (graphQuery.isError || !graphQuery.data) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <p className="text-sm text-nova-danger">
          Failed to load map: {(graphQuery.error as Error)?.message}
        </p>
      </div>
    );
  }

  return (
    <>
      <MapView graph={graphQuery.data} liveStatus={liveStatus} />
      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </>
  );
}