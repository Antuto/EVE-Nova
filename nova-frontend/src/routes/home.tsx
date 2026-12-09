import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Home — lists the maps available to the signed-in user. */
export function Home() {
  const mapsQuery = useQuery({ queryKey: ["maps"], queryFn: api.maps });

  return (
    <div className="mx-auto max-w-5xl p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Your Maps</h1>
        <p className="mt-1 text-sm text-nova-muted">
          Select a map to view its star systems and connections.
        </p>
      </header>

      {mapsQuery.isLoading && (
        <p className="text-sm text-nova-muted">Loading maps…</p>
      )}

      {mapsQuery.isError && (
        <p className="text-sm text-nova-danger">
          Failed to load maps: {(mapsQuery.error as Error)?.message}
        </p>
      )}

      {mapsQuery.data && mapsQuery.data.maps.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-nova-muted">
            No maps available yet. Ask to be invited to a map, or create one from the legacy UI.
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {mapsQuery.data?.maps.map((map) => (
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