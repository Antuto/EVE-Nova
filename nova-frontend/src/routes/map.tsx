import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { MapView } from "@/components/map/map-view";
import { demoGraph } from "@/demo/data";
import { isDemoMode } from "@/demo/mode";

/**
 * Map view — the interactive wormhole-first canvas (Phase 5).
 *
 * In dev demo mode (`?demo=1`) it renders a sample wormhole chain instead of
 * hitting the API, so the canvas can be previewed without a backend or EVE SSO.
 */
export function MapPage() {
  const { slug } = useParams<{ slug: string }>();
  const demo = isDemoMode();

  const graphQuery = useQuery({
    queryKey: ["map-graph", slug],
    queryFn: () => api.mapGraph(slug!),
    enabled: Boolean(slug) && !demo,
  });

  if (demo) {
    return <MapView graph={demoGraph} />;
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

  return <MapView graph={graphQuery.data} />;
}