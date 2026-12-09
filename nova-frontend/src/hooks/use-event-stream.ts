import { useEffect, useRef, useState } from "react";

/** A raw SSE event as delivered by `/api/spa/maps/:slug/events/stream`. */
export interface MapEvent {
  type: string;
  id?: string;
  payload?: Record<string, unknown>;
  [key: string]: unknown;
}

export type StreamStatus = "connecting" | "connected" | "disconnected" | "disabled";

/**
 * Every event type the backend can emit (`WandererApp.ExternalEvents.Event`).
 * SSE events carry an `event:` field, so the browser dispatches one listener per
 * type — we subscribe to the full list and forward everything to `onEvent`.
 */
const EVENT_TYPES = [
  "connected",
  "add_system",
  "deleted_system",
  "system_renamed",
  "system_metadata_changed",
  "signatures_updated",
  "signature_added",
  "signature_removed",
  "connection_added",
  "connection_removed",
  "connection_updated",
  "character_added",
  "character_removed",
  "character_updated",
  "characters_updated",
  "map_kill",
  "acl_member_added",
  "acl_member_removed",
  "acl_member_updated",
  "rally_point_added",
  "rally_point_removed",
] as const;

/**
 * Subscribes to a map's live event stream over SSE (session cookie is sent
 * automatically, same-origin). `EventSource` reconnects on its own after a drop;
 * the returned status tracks open/error for the UI indicator.
 *
 * Pass `slug = undefined` to disable (e.g. demo mode).
 */
export function useEventStream(
  slug: string | undefined,
  onEvent: (event: MapEvent) => void,
): StreamStatus {
  const [status, setStatus] = useState<StreamStatus>(slug ? "connecting" : "disabled");
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!slug) {
      setStatus("disabled");
      return;
    }

    setStatus("connecting");
    const es = new EventSource(
      `/api/spa/maps/${encodeURIComponent(slug)}/events/stream`,
    );

    es.onopen = () => setStatus("connected");
    es.onerror = () => setStatus("disconnected");

    const listeners: Array<[string, (e: MessageEvent) => void]> = EVENT_TYPES.map(
      (type) => [
        type,
        (e: MessageEvent) => {
          try {
            const data = JSON.parse(e.data) as MapEvent;
            onEventRef.current({ ...data, type: data.type ?? type });
          } catch {
            // Ignore malformed frames; EventSource keeps the connection alive.
          }
        },
      ],
    );
    for (const [type, listener] of listeners) {
      es.addEventListener(type, listener);
    }

    return () => {
      for (const [type, listener] of listeners) {
        es.removeEventListener(type, listener);
      }
      es.close();
    };
  }, [slug]);

  return status;
}