import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Map view — placeholder for Phase 5 (reactflow canvas).
 * For now it confirms the SPA can load a map's graph payload from the API.
 */
export function MapPage() {
  const { slug } = useParams<{ slug: string }>();
  const graphQuery = useQuery({
    queryKey: ["map-graph", slug],
    queryFn: () => api.mapGraph(slug!),
    enabled: Boolean(slug),
  });

  return (
    <div className="mx-auto max-w-5xl p-8">
      <Link to="/" className="text-sm text-nova-muted hover:text-nova-text">
        ← Back to maps
      </Link>

      {graphQuery.isLoading && <p className="mt-4 text-sm text-nova-muted">Loading map…</p>}

      {graphQuery.isError && (
        <p className="mt-4 text-sm text-nova-danger">
          Failed to load map: {(graphQuery.error as Error)?.message}
        </p>
      )}

      {graphQuery.data && (
        <>
          <header className="mt-4 mb-6">
            <h1 className="text-2xl font-semibold tracking-tight">{graphQuery.data.map.name}</h1>
            <p className="mt-1 text-sm text-nova-muted">
              {graphQuery.data.systems.length} systems · {graphQuery.data.connections.length}{" "}
              connections
            </p>
          </header>

          <Card>
            <CardHeader>
              <CardTitle>Interactive map</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-nova-muted">
                The reactflow canvas lands here in Phase 5. The graph payload is already loading
                correctly from <code className="font-mono">/api/spa/maps/:slug/graph</code>.
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}