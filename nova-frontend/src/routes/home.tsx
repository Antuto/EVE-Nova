import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { demoGraph } from "@/demo/data";
import { isDemoMode } from "@/demo/mode";

/** Home — lists the maps available to the signed-in user. */
export function Home() {
  const demo = isDemoMode();
  const mapsQuery = useQuery({
    queryKey: ["maps"],
    queryFn: api.maps,
    enabled: !demo,
  });

  // Demo mode: show the sample map instead of querying the (absent) backend.
  const maps = demo
    ? [{ id: demoGraph.map.id, slug: demoGraph.map.slug, name: demoGraph.map.name, description: "Sample C2→C6 wormhole chain (demo data).", scope: null }]
    : mapsQuery.data?.maps ?? [];

  return (
    <div className="mx-auto max-w-5xl p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Your Maps</h1>
        <p className="mt-1 text-sm text-nova-muted">
          Select a map to view its star systems and connections.
        </p>
      </header>

      {!demo && mapsQuery.isLoading && (
        <p className="text-sm text-nova-muted">Loading maps…</p>
      )}

      {!demo && mapsQuery.isError && (
        <p className="text-sm text-nova-danger">
          Failed to load maps: {(mapsQuery.error as Error)?.message}
        </p>
      )}

      {!demo && maps.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-nova-muted">
            No maps available yet. Ask to be invited to a map, or create one from the legacy UI.
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {maps.map((map) => (
          <Link key={map.id} to={`/map/${map.slug}`} className="group">
            <Card className="h-full transition-colors group-hover:border-nova-accent">
              <CardHeader>
                <CardTitle className="group-hover:text-nova-accent">{map.name}</CardTitle>
                <CardDescription className="font-mono text-xs">{map.slug}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="line-clamp-2 text-sm text-nova-muted">
                  {map.description || "No description."}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}