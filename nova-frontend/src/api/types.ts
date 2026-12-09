/**
 * Typed contract for the EVE Nova SPA API (`/api/spa/*`).
 *
 * These mirror the hand-shaped JSON produced by `WandererAppWeb.SpaController`.
 * Keeping the types here (rather than importing from the backend) gives the
 * SPA a stable, explicit contract independent of the Elixir resources.
 */

export interface CharacterSummary {
  id: string;
  eve_id: string;
  name: string;
  online: boolean;
  corporation_name: string | null;
  alliance_name: string | null;
  solar_system_id: number | null;
  ship_name: string | null;
}

export interface SessionUser {
  id: string;
  hash: string;
  role: "admin" | "user";
  characters: CharacterSummary[];
}

export interface SessionResponse {
  authenticated: true;
  user: SessionUser;
}

export interface MapSummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  scope: string | null;
}

export interface MapsResponse {
  maps: MapSummary[];
}

/** Boolean permission map from `WandererApp.Permissions.get_permissions/1`. */
export interface MapPermissions {
  admin_map: boolean;
  manage_map: boolean;
  view_system: boolean;
  view_character: boolean;
  view_connection: boolean;
  add_system: boolean;
  add_connection: boolean;
  update_system: boolean;
  track_character: boolean;
  delete_connection: boolean;
  delete_system: boolean;
  lock_system: boolean;
  add_acl: boolean;
  delete_acl: boolean;
  delete_map: boolean;
}

export interface MapDetailResponse {
  map: MapSummary;
  permissions: MapPermissions;
}

export interface MapSystem {
  id: string;
  solar_system_id: number;
  name: string | null;
  status: number | null;
  visible: boolean;
  locked: boolean;
  position_x: number | null;
  position_y: number | null;
  tag: string | null;
  description: string | null;
  labels: string | null;
  inserted_at: string;
  updated_at: string;
  /**
   * Static SDE data joined by `solar_system_id` (from `map_solar_system_v2`).
   * `null`/empty when the system is not in the solar-system table (custom or
   * off-grid systems) — the canvas then falls back to neutral styling.
   */
  system_class: number | null;
  security: string | null;
  class_title: string | null;
  statics: string[];
  /**
   * Destination wormhole class ids of `statics`, sorted by class id (resolved
   * backend-side through the wormhole-type `dest`, like the legacy node chips).
   */
  static_classes: number[];
  effect_name: string | null;
  is_shattered: boolean | null;
  type_description: string | null;
  solar_system_name: string | null;
}

export interface MapConnection {
  id: string;
  solar_system_source: number;
  solar_system_target: number;
  type: number | null;
  time_status: number | null;
  mass_status: number | null;
  ship_size_type: number | null;
  /** Wormhole signature name (e.g. "J123456"); null for gates/bridges. */
  wormhole_type: string | null;
  inserted_at: string;
  updated_at: string;
}

/** A structure anchored in one of the map's systems. */
export interface MapStructure {
  id: string;
  system_id: string;
  /** Slug of the map the structure's system belongs to (for deep links). */
  map_slug: string | null;
  solar_system_id: number;
  solar_system_name: string | null;
  structure_type: string | null;
  structure_type_id: string | null;
  name: string | null;
  owner_name: string | null;
  owner_ticker: string | null;
  status: string | null;
}

/** `GET /api/spa/structures` — structures across all the user's maps. */
export interface StructuresResponse {
  structures: MapStructure[];
  maps: MapSummary[];
}

export interface MapGraphResponse {
  map: { id: string; slug: string; name: string };
  systems: MapSystem[];
  connections: MapConnection[];
  structures: MapStructure[];
}

export interface ApiError {
  error: string;
}