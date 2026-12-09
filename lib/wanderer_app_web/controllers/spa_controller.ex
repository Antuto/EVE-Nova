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
  alias WandererApp.CachedInfo
  alias WandererApp.Api.{MapSystem, MapConnection, MapSystemStructure}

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
  GET /api/spa/maps/:slug/graph — systems + connections + structures for a map.

  This is the SPA's map-rendering endpoint. Systems carry their static SDE data
  (class/security/statics/effect) joined by `solar_system_id`; connections carry
  `wormhole_type`. Shapes mirror the proven `Api.MapSystemsConnectionsController`.
  """
  def graph(conn, %{"slug" => slug}) do
    user = conn.assigns.current_user

    case fetch_authorized_map(slug, user) do
      {:ok, map} ->
        case load_map_data(map, user) do
          {:ok, systems, connections} ->
            static_infos = load_static_infos(systems)
            static_class_ids = load_static_class_map()
            structures = load_structures(systems, user)

            conn
            |> put_status(:ok)
            |> json(%{
              map: %{id: map.id, slug: map.slug, name: map.name},
              systems: Enum.map(systems, &format_system(&1, static_infos, static_class_ids)),
              connections: Enum.map(connections, &format_connection/1),
              structures: Enum.map(structures, &format_structure(&1, map.slug))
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

  @doc """
  GET /api/spa/structures — every structure anchored in a system of a map the
  user can access, across all their maps (Phase 7 structures page).
  """
  def structures(conn, _params) do
    user = conn.assigns.current_user
    {:ok, available} = Maps.get_available_maps(user)
    map_ids = Enum.map(available, & &1.id)
    slug_by_map = Map.new(available, &{&1.id, &1.slug})

    systems =
      if map_ids == [] do
        []
      else
        MapSystem
        |> Ash.Query.filter(expr(map_id in ^map_ids))
        |> Ash.read!(actor: user)
      end

    system_ids = Enum.map(systems, & &1.id)
    slug_by_system = Map.new(systems, &{&1.id, Map.get(slug_by_map, &1.map_id)})

    structures =
      if system_ids == [] do
        []
      else
        MapSystemStructure
        |> Ash.Query.filter(expr(system_id in ^system_ids))
        |> Ash.read!(actor: user)
      end

    conn
    |> put_status(:ok)
    |> json(%{
      structures:
        Enum.map(structures, fn st -> format_structure(st, Map.get(slug_by_system, st.system_id)) end),
      maps: Enum.map(available, &map_summary/1)
    })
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

  # Join static SDE data (system class, security, statics, effect) for each system
  # by solar_system_id. CachedInfo loads and caches the whole solar-system table on
  # first use, so this is one bulk load plus cheap per-system lookups. Returns a map
  # keyed by solar_system_id; systems absent from the table map to nil (the SPA then
  # falls back to neutral styling).
  defp load_static_infos(systems) do
    Map.new(systems, fn system ->
      {system.solar_system_id, CachedInfo.get_system_static_info!(system.solar_system_id)}
    end)
  end

  # Structures attached to any of the map's systems. Access is already guaranteed by
  # fetch_authorized_map; the plain User actor satisfies MapScoped's trusted bypass.
  defp load_structures(systems, user) do
    system_ids = Enum.map(systems, & &1.id)

    if system_ids == [] do
      []
    else
      try do
        MapSystemStructure
        |> Ash.Query.filter(expr(system_id in ^system_ids))
        |> Ash.read!(actor: user)
      rescue
        error ->
          Logger.error(
            "[SpaController] unexpected error loading structures: " <>
              Exception.format(:error, error, __STACKTRACE__)
          )

          []
      end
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

  # Wormhole signature name -> destination wormhole class id (numeric). Mirrors the
  # legacy `sortWHClasses` resolution: SDE statics are signature names (e.g. "A239")
  # that resolve through the wormhole type's `dest` (e.g. "c2") to a class id (2).
  # Unresolvable names are dropped; the SPA colours each chip by class id.
  defp load_static_class_map do
    with {:ok, types} when is_list(types) <- CachedInfo.get_wormhole_types(),
         {:ok, classes} when is_list(classes) <- CachedInfo.get_wormhole_classes() do
      class_id_by_key = Map.new(classes, &{&1.id, &1.wormhole_class_id})

      Map.new(types, fn type ->
        dest_key = type.dest |> List.wrap() |> List.first()
        {type.name, Map.get(class_id_by_key, dest_key)}
      end)
    else
      _ -> %{}
    end
  end

  defp format_system(system, static_infos, static_class_ids) do
    info = Map.get(static_infos, system.solar_system_id)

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
      updated_at: system.updated_at,
      # Static SDE data joined by solar_system_id (nil when the system is not in the
      # solar-system table, e.g. a custom/off-grid system — SPA falls back to neutral).
      system_class: info && info.system_class,
      security: info && info.security,
      class_title: info && info.class_title,
      statics: (info && info.statics) || [],
      # Destination wormhole class ids of the statics, sorted by class id (the
      # legacy node renders these as coloured C1/C2/… chips).
      static_classes:
        ((info && info.statics) || [])
        |> Enum.map(&Map.get(static_class_ids, &1))
        |> Enum.reject(&is_nil/1)
        |> Enum.sort(),
      effect_name: info && info.effect_name,
      is_shattered: info && info.is_shattered,
      type_description: info && info.type_description,
      solar_system_name: info && info.solar_system_name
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
      wormhole_type: connection.wormhole_type,
      inserted_at: connection.inserted_at,
      updated_at: connection.updated_at
    }
  end

  defp format_structure(structure, map_slug) do
    %{
      id: structure.id,
      system_id: structure.system_id,
      map_slug: map_slug,
      solar_system_id: structure.solar_system_id,
      solar_system_name: structure.solar_system_name,
      structure_type: structure.structure_type,
      structure_type_id: structure.structure_type_id,
      name: structure.name,
      owner_name: structure.owner_name,
      owner_ticker: structure.owner_ticker,
      status: structure.status
    }
  end
end