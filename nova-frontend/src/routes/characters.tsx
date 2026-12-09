import { Users, Map as MapIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppSession } from "@/hooks/session-context";
import { cn } from "@/lib/utils";

/**
 * Characters page (Phase 7 V1) — the signed-in user's tracked EVE characters:
 * presence, corporation/alliance and current location.
 *
 * The full legacy sheet (attributes, implants, wallet) needs an ESI proxy and
 * is part of the parity sweep (Phase 12); this page covers the list + location.
 */
export function CharactersPage() {
  const session = useAppSession();
  const characters = session?.user.characters ?? [];

  return (
    <div className="mx-auto max-w-5xl p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Characters</h1>
        <p className="mt-1 text-sm text-nova-muted">
          Your tracked characters and where they are.
        </p>
      </header>

      {characters.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-sm text-nova-muted">
            <Users className="h-8 w-8 opacity-40" />
            No characters tracked yet.
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {characters.map((ch) => (
          <Card key={ch.id}>
            <CardHeader className="flex-row items-center gap-3">
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold",
                  ch.online ? "bg-green-500/15 text-green-400" : "bg-nova-surface-2 text-nova-muted",
                )}
              >
                {ch.name[0]?.toUpperCase() ?? "?"}
              </div>
              <div className="min-w-0">
                <CardTitle className="truncate">{ch.name}</CardTitle>
                <p className="truncate text-xs text-nova-muted">
                  {ch.corporation_name ?? "—"}
                  {ch.alliance_name ? ` · ${ch.alliance_name}` : ""}
                </p>
              </div>
              <span
                className={cn(
                  "ml-auto rounded px-2 py-0.5 text-xs",
                  ch.online ? "bg-green-500/15 text-green-400" : "bg-nova-surface-2 text-nova-muted",
                )}
              >
                {ch.online ? "Online" : "Offline"}
              </span>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              <p className="flex items-center gap-2 text-nova-muted">
                <MapIcon className="h-3.5 w-3.5" />
                {ch.solar_system_id != null ? (
                  <>
                    Solar system <span className="font-mono">#{ch.solar_system_id}</span>
                  </>
                ) : (
                  "Location unknown"
                )}
              </p>
              {ch.ship_name && (
                <p className="text-nova-muted">
                  Ship: <span className="text-nova-text">{ch.ship_name}</span>
                </p>
              )}
              <p className="font-mono text-xs text-nova-muted">EVE ID {ch.eve_id}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}