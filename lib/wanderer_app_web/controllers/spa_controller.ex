defmodule WandererAppWeb.SpaController do
  @moduledoc """
  JSON endpoints for the EVE Nova SPA, authenticated by browser session via the
  `:spa_session` pipeline (see `WandererAppWeb.Plugs.CheckSpaSession`).

  Access control reuses the same context functions the LiveViews rely on
  (`WandererApp.Maps.get_available_maps/1` and
  `WandererApp.MapRepo.get_by_slug_with_permissions/2`), so a session user only
  ever sees maps they have access to. This is deliberately **not** the token-only
  AshJsonApi surface (`/api/v1`); it is the first-party API the React SPA calls.

  Responses are hand-shaped (not JSON:API) to keep the SPA contract stable and
  to avoid leaking sensitive fields (API keys, tokens, ACL internals).
  """
  use WandererAppWeb, :controller

  require Ash.Query
  require Logger
  import Ash.Expr

  alias WandererApp.Maps
  alias WandererApp.MapRepo
  alias WandererApp.Permissions
  alias WandererApp.Api.{MapSystem, MapConnection}

  @doc """
  GET /api/spa/session — whoami.

  Returns the authenticated user plus a safe character summary (no tokens).
  """
  def session(conn, _params) do
    user = conn.assigns.current_user

    conn
    |> put_status(:ok)
    |> json(%{
      authenticated: true,
      user: %{
        id: user.id,
        hash: user.hash,
        role: conn.assigns.current_user_role,
        characters: Enum.map(user.characters || [], &character_summary/1)
      }
    })
  end

  @doc """
  GET /api/spa/maps — maps available to the current user.
  """
  def maps(conn, _params) do
    user = conn.assigns.current_user
    {:ok, maps} = Maps.get_available_maps(user)

    conn
    |> put_status(:ok)
    |> json(%{maps: Enum.map(maps, &map_summary/1)})
  end

  @doc """
  GET /api/spa/maps/:slug — a single map + the user's permission mask on it.
  """
  def map(conn, %{"slug" => slug}) do
    user = conn.assigns.current_user

    case fetch_authorized_map(slug, user) do
      {:ok, map} ->
        conn
        |> put_status(:ok)
        |> json(%{
          map: map_summary(map),
          permissions: Permissions.get_permissions(map.user_permissions || 0)
        })

      :error ->
        not_found(conn)
    end
  end

  @doc """
  GET /api/spa/maps/:slug/graph — systems + connections for a map in one payload.

  This is the SPA's map-rendering endpoint. Structures are loaded in a follow-up
  (see TODO); systems + connections mirror the proven
  `Api.MapSystemsConnectionsController` shape.
  """
  def graph(conn, %{"slug" => slug}) do
    user = conn.assigns.current_user

    case fetch_authorized_map(slug, user) do
      {:ok, map} ->
        case load_map_data(map, user) do
          {:ok, systems, connections} ->
            conn
            |> put_status(:ok)
            |> json(%{
              map: %{id: map.id, slug: map.slug, name: map.name},
              systems: Enum.map(systems, &format_system/1),
              connections: Enum.map(connections, &format_connection/1)
            })

          {:error, :internal} ->
            conn
            |> put_status(:internal_server_error)
            |> json(%{error: "Internal server error"})
        end

      :error ->
        not_found(conn)
    end
  end

  # --- access control ---

  # A map is accessible to the user iff its slug appears in the user's available
  # maps — the same source of truth as GET /api/spa/maps. Returns a generic 404
  # for both "missing" and "no access" so the endpoint never leaks existence.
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

  # Mirrors Api.MapSystemsConnectionsController.load_map_data: the domain gate is
  # `authorize :when_requested`, so reads must carry the actor. Access is already
  # guaranteed by fetch_authorized_map; this only guards against unexpected
  # failures (DB outage) surfacing as a benign 404.
  defp load_map_data(map, user) do
    try do
      systems =
        MapSystem
        |> Ash.Query.filter(expr(map_id == ^map.id and visible == true))
        |> Ash.read!(actor: user)

      connections =
        MapConnection
        |> Ash.Query.filter(expr(map_id == ^map.id))
        |> Ash.read!(actor: user)

      {:ok, systems, connections}
    rescue
      error ->
        Logger.error(
          "[SpaController] unexpected error loading map #{map.id}: " <>
            Exception.format(:error, error, __STACKTRACE__)
        )

        {:error, :internal}
    end
  end

  defp not_found(conn) do
    conn
    |> put_status(:not_found)
    |> json(%{error: "Map not found"})
  end

  # --- formatters (safe, stable SPA contract) ---

  defp character_summary(c) do
    %{
      id: c.id,
      eve_id: c.eve_id,
      name: c.name,
      online: c.online,
      corporation_name: c.corporation_name,
      alliance_name: c.alliance_name,
      solar_system_id: c.solar_system_id,
      ship_name: c.ship_name
    }
  end

  defp map_summary(map) do
    %{
      id: map.id,
      slug: map.slug,
      name: map.name,
      description: map.description,
      scope: map.scope
    }
  end

  defp format_system(system) do
    %{
      id: system.id,
      solar_system_id: system.solar_system_id,
      name: system.name || system.custom_name,
      status: system.status,
      visible: system.visible,
      locked: system.locked,
      position_x: system.position_x,
      position_y: system.position_y,
      tag: system.tag,
      description: system.description,
      labels: system.labels,
      inserted_at: system.inserted_at,
      updated_at: system.updated_at
    }
  end

  defp format_connection(connection) do
    %{
      id: connection.id,
      solar_system_source: connection.solar_system_source,
      solar_system_target: connection.solar_system_target,
      type: connection.type,
      time_status: connection.time_status,
      mass_status: connection.mass_status,
      ship_size_type: connection.ship_size_type,
      inserted_at: connection.inserted_at,
      updated_at: connection.updated_at
    }
  end
end