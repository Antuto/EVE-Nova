import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, Search } from "lucide-react";
import { api } from "@/api/client";
import type { StructuresResponse } from "@/api/types";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { demoGraph } from "@/demo/data";
import { isDemoMode } from "@/demo/mode";

/** Demo payload so the page renders sample structures without a backend. */
const demoStructures: StructuresResponse = {
  structures: demoGraph.structures,
  maps: [
    {
      id: demoGraph.map.id,
      slug: demoGraph.map.slug,
      name: demoGraph.map.name,
      description: null,
      scope: null,
    },
  ],
};

/**
 * Structures page (Phase 7) — every structure anchored in a system of a map the
 * user can access, across all their maps. Search + map filter; rows link to the
 * owning map so the structure can be located on the canvas.
 */
export function StructuresPage() {
  const demo = isDemoMode();
  const query = useQuery({
    queryKey: ["structures"],
    queryFn: api.structures,
    enabled: !demo,
  });
  const data = demo ? demoStructures : query.data;
  const [search, setSearch] = useState("");
  const [mapFilter, setMapFilter] = useState<string>("");

  const mapNameBySlug = useMemo(() => {
    const m = new Map<string, string>();
    for (const map of data?.maps ?? []) m.set(map.slug, map.name);
    return m;
  }, [data]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.structures ?? []).filter((st) => {
      if (mapFilter && st.map_slug !== mapFilter) return false;
      if (!q) return true;
      return [st.name, st.structure_type, st.owner_name, st.owner_ticker, st.solar_system_name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [data, search, mapFilter]);

  return (
    <div className="mx-auto max-w-6xl p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Structures</h1>
        <p className="mt-1 text-sm text-nova-muted">
          Structures anchored in your maps' solar systems.
        </p>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-nova-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, type, owner…"
            className="w-full rounded-md border border-nova-border bg-nova-bg py-1.5 pl-8 pr-2 text-sm outline-none placeholder:text-nova-muted focus:border-nova-accent"
          />
        </div>
        <select
          value={mapFilter}
          onChange={(e) => setMapFilter(e.target.value)}
          className="rounded-md border border-nova-border bg-nova-bg px-2 py-1.5 text-sm outline-none focus:border-nova-accent"
        >
          <option value="">All maps</option>
          {(data?.maps ?? []).map((m) => (
            <option key={m.id} value={m.slug}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {!demo && query.isLoading && <p className="text-sm text-nova-muted">Loading structures…</p>}
      {!demo && query.isError && (
        <p className="text-sm text-nova-danger">
          Failed to load structures: {(query.error as Error)?.message}
        </p>
      )}

      {data && rows.length === 0 && (
        <Card>
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-nova-muted">
            <Building2 className="h-8 w-8 opacity-40" />
            No structures match.
          </div>
        </Card>
      )}

      <div className="overflow-hidden rounded-lg border border-nova-border">
        <table className="w-full text-sm">
          <thead className="bg-nova-surface text-left text-xs uppercase tracking-wide text-nova-muted">
            <tr>
              <th className="px-4 py-2.5">Structure</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5">System</th>
              <th className="px-4 py-2.5">Map</th>
              <th className="px-4 py-2.5">Owner</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((st) => (
              <tr key={st.id} className="border-t border-nova-border hover:bg-nova-surface/60">
                <td className="px-4 py-2.5 font-medium">{st.name ?? "—"}</td>
                <td className="px-4 py-2.5 text-nova-muted">{st.structure_type ?? "—"}</td>
                <td className="px-4 py-2.5">
                  {st.solar_system_name ?? `#${st.solar_system_id}`}
                </td>
                <td className="px-4 py-2.5">
                  {st.map_slug ? (
                    <Link
                      to={`/map/${st.map_slug}`}
                      className="text-nova-accent hover:underline"
                    >
                      {mapNameBySlug.get(st.map_slug) ?? st.map_slug}
                    </Link>
                  ) : (
                    <span className="text-nova-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-nova-muted">
                  {st.owner_name ?? "—"}
                  {st.owner_ticker ? ` [${st.owner_ticker}]` : ""}
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-xs",
                      st.status === "reinforced"
                        ? "bg-yellow-500/15 text-yellow-400"
                        : "bg-nova-surface-2 text-nova-muted",
                    )}
                  >
                    {st.status ?? "unknown"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

