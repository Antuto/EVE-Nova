defmodule WandererAppWeb.SpaEventsController do
  @moduledoc """
  Session-authenticated Server-Sent Events stream for the EVE Nova SPA.

  Mirrors `WandererAppWeb.Api.EventsController.stream/2` (same wire format, same
  `SseStreamManager`/`EventFilter` machinery) but authenticates with the browser's
  Ueberauth session cookie via the `:spa_session` pipeline instead of the map's
  public API key. Access control reuses the same rule as `SpaController`: the map
  slug must appear in the user's available maps.

  The client key handed to `SseStreamManager` is `"user:<id>"`, so the per-key
  connection limit applies per user rather than per API key.
  """

  use WandererAppWeb, :controller

  alias WandererApp.Maps
  alias WandererApp.MapRepo
  alias WandererApp.ExternalEvents.{SseStreamManager, EventFilter, MapEventRelay}

  require Logger

  @doc """
  GET /api/spa/maps/:slug/events/stream

  Query parameters (same as the external SSE API):
  - `events`: comma-separated event types to filter (default: all)
  - `last_event_id`: ULID for backfill of missed events (optional)
  """
  def stream(conn, %{"slug" => slug} = params) do
    user = conn.assigns.current_user

    case fetch_authorized_map(slug, user) do
      {:ok, map} -> establish(conn, map, user, params)
      :error -> conn |> put_status(:not_found) |> json(%{error: "Map not found"})
    end
  end

  # Same source of truth as GET /api/spa/maps (see SpaController.fetch_authorized_map).
  defp fetch_authorized_map(slug, user) do
    {:ok, available} = Maps.get_available_maps(user)

    if Enum.any?(available, &(&1.slug == slug)) do
      case MapRepo.get_by_slug_with_permissions(slug, user) do
        {:ok, map} -> {:ok, map}
        _ -> :error
      end
    else
      :error
    end
  end

  defp establish(conn, map, user, params) do
    event_filter = EventFilter.parse(Map.get(params, "events"))
    client_key = "user:#{user.id}"

    case SseStreamManager.add_client(map.id, client_key, self(), event_filter) do
      {:ok, _ref} ->
        conn =
          conn
          |> put_resp_content_type("text/event-stream")
          |> put_resp_header("cache-control", "no-cache")
          |> put_resp_header("connection", "keep-alive")
          |> put_resp_header("x-accel-buffering", "no")
          |> send_chunked(200)

        conn =
          send_event(conn, %{
            type: "connected",
            id: Ecto.ULID.generate(),
            data: %{map_id: map.id, server_time: DateTime.utc_now() |> DateTime.to_iso8601()}
          })

        # Resume after a drop: the browser replays `Last-Event-ID` automatically
        # (SSE spec), but a manual reconnect can pass it as a query param.
        last_event_id =
          Map.get(params, "last_event_id") ||
            Enum.find_value(get_req_header(conn, "last-event-id"), & &1)

        conn =
          case last_event_id do
            nil -> conn
            last_event_id -> backfill(conn, map.id, last_event_id, event_filter)
          end

        stream_loop(conn, map.id, client_key, event_filter)

      {:error, reason} ->
        Logger.warning("[SpaEventsController] SSE client rejected for map #{map.id}: #{inspect(reason)}")

        conn
        |> put_resp_content_type("application/json")
        |> send_resp(
          503,
          Jason.encode!(%{error: "Live event stream unavailable", code: "SSE_UNAVAILABLE"})
        )
    end
  end

  # Replays events newer than `last_event_id` so reconnecting clients don't miss
  # anything (same mechanism as the external SSE API).
  defp backfill(conn, map_id, last_event_id, event_filter) do
    case MapEventRelay.get_events_since_ulid(map_id, last_event_id) do
      {:ok, events} ->
        Enum.reduce(events, conn, fn event_data, acc ->
          event = decode_event(event_data)

          if event && EventFilter.matches?(event["type"], event_filter) do
            send_event(acc, event)
          else
            acc
          end
        end)

      {:error, reason} ->
        Logger.error("[SpaEventsController] backfill failed: #{inspect(reason)}")
        conn
    end
  end

  defp decode_event(binary) when is_binary(binary) do
    case Jason.decode(binary) do
      {:ok, decoded} -> decoded
      {:error, _} -> nil
    end
  end

  defp decode_event(map) when is_map(map), do: map
  defp decode_event(_), do: nil

  # Streaming loop: forwards filtered events, sends a keepalive every 30s, and
  # cleans the client registration when the connection drops.
  defp stream_loop(conn, map_id, client_key, event_filter) do
    receive do
      {:sse_event, event_json} ->
        event = decode_event(event_json)

        conn =
          if event && EventFilter.matches?(event["type"], event_filter) do
            send_event(conn, event)
          else
            conn
          end

        stream_loop(conn, map_id, client_key, event_filter)

      :keepalive ->
        stream_loop(send_keepalive(conn), map_id, client_key, event_filter)
    after
      30_000 ->
        stream_loop(send_keepalive(conn), map_id, client_key, event_filter)
    end
  rescue
    _error in [Plug.Conn.WrapperError, DBConnection.ConnectionError] ->
      SseStreamManager.remove_client(map_id, client_key, self())
      :ok

    error ->
      Logger.error("[SpaEventsController] unexpected stream error: #{inspect(error)}")
      SseStreamManager.remove_client(map_id, client_key, self())
      reraise error, __STACKTRACE__
  end

  defp send_event(conn, event) do
    case chunk(conn, format_sse_event(event)) do
      {:ok, conn} ->
        conn

      {:error, :enotconn} ->
        raise Plug.Conn.WrapperError, conn: conn, kind: :error, reason: :enotconn, stack: []
    end
  end

  defp send_keepalive(conn) do
    case chunk(conn, ": keepalive\n\n") do
      {:ok, conn} ->
        conn

      {:error, :enotconn} ->
        raise Plug.Conn.WrapperError, conn: conn, kind: :error, reason: :enotconn, stack: []
    end
  end

  # Same wire format as Api.EventsController.format_sse_event/1.
  defp format_sse_event(event) do
    data = []

    data =
      case Map.get(event, "type") || Map.get(event, :event) do
        nil -> data
        event_type -> ["event: #{event_type}\n" | data]
      end

    data =
      case Map.get(event, "id") || Map.get(event, :id) do
        nil -> data
        id -> ["id: #{id}\n" | data]
      end

    data =
      case Map.get(event, :data) do
        nil ->
          ["data: #{Jason.encode!(event)}\n" | data]

        event_data when is_binary(event_data) ->
          ["data: #{event_data}\n" | data]

        event_data ->
          ["data: #{Jason.encode!(event_data)}\n" | data]
      end

    data
    |> Enum.reverse()
    |> Enum.join("")
    |> Kernel.<>("\n")
  end
end