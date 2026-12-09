# Wanderer API Audit

> Read-only audit of the HTTP surface of the Wanderer (EVE map tool) application,
> performed in preparation for a future React SPA (`nova-frontend/`).
> Audit date: 2026-12-09. All line numbers refer to the state of the repo at audit time.

This document covers six areas:

1. [Routes](#1-routes)
2. [AshJsonApi resources (`/api/v1`)](#2-ashjsonapi-resources)
3. [Server-Sent Events (SSE)](#3-server-sent-events)
4. [LiveViews](#4-liveviews)
5. [Gap matrix for a React SPA](#5-gap-matrix-for-a-react-spa)
6. [Authentication mechanisms](#6-authentication-mechanisms)

---

## 1. Routes

All routes are defined in `lib/wanderer_app_web/router.ex` (627 lines) unless noted.
There is no separate `docs/`-level route manifest; the router is the source of truth.

### 1.1 Pipelines

| Pipeline | Line | Plugs / notes |
|---|---|---|
| `:admin_bauth` | 89 | `admin_basic_auth` (HTTP Basic, `WandererAppWeb.BasicAuth`) |
| `:browser` | 93 | `accepts ["html"]`, session, live flash, root layout, `protect_from_forgery`, secure headers, dynamic CSP (`PlugContentSecurityPolicy`), `WandererAppWeb.Plugs.SetUser` (line 160) |
| `:blog` | 163 | `put_layout :blog` |
| `:require_auth` | 167 | `require_authenticated_user` |
| `:api` | 171 | `ContentNegotiation`, `accepts ["json"]`, `CheckApiDisabled` |
| `:api_versioned` | 178 | JSON, `CheckApiDisabled`, `RequestValidator`, `ApiVersioning`, `ResponseSanitizer` |
| `:api_map` | 187 | `CheckMapApiKey`, `CheckMapSubscription`, `AssignMapOwner` |
| `:api_sse` | 193 | `CheckApiDisabled`, `CheckSseDisabled`, `CheckMapApiKey`, `CheckMapSubscription`, `AssignMapOwner` |
| `:api_kills` | 201 | (no extra plugs; marker pipeline) |
| `:api_character` | 205 | `CheckCharacterApiDisabled` |
| `:api_webhooks` | 209 | `CheckWebhooksDisabled` |
| `:api_acl` | 213 | `CheckAclApiKey` |
| `:api_spec` / `:api_spec_v1` / `:api_spec_combined` | 217 / 223 / 229 | `OpenApiSpex.Plug.PutApiSpec` (spec source differs per scope) |
| `:api_v1` | 236 | `ContentNegotiation`, `accepts ["json", "json-api"]`, `fetch_session`, `CheckApiDisabled`, `JsonApiPerformanceMonitor`, `CheckJsonApiAuth` |

> **Note:** there is currently **no `:spa_session` pipeline**. See §6.5 for what a
> browser-SPA auth pipeline would have to add.

### 1.2 Legacy map API — `/api/map` and `/api/maps/:map_identifier`

Pipelines `[:api, :api_map]` (Bearer map API key required unless noted).

| Method | Path | Controller:action | Line | Notes |
|---|---|---|---|---|
| GET | `/api/map/systems-kills/` | `MapAPIController:list_systems_kills` | 257 | `:api_kills` pipeline too |
| GET | `/api/map/audit` | `MapAuditAPIController:index` | 262 | |
| GET | `/api/map/systems` | `MapSystemAPIController:list_systems` | 264 | **Deprecated** — use `/api/maps/:id/systems` |
| GET | `/api/map/system` | `MapSystemAPIController:show_system` | 265 | **Deprecated** |
| GET | `/api/map/connections` | `MapConnectionAPIController:list_all_connections` | 266 | **Deprecated** |
| GET | `/api/map/characters` | `MapAPIController:list_tracked_characters` | 267 | **Deprecated** |
| GET | `/api/map/structure-timers` | `MapAPIController:show_structure_timers` | 268 | **Deprecated** |
| GET | `/api/map/character-activity` | `MapAPIController:character_activity` | 269 | **Deprecated** |
| GET | `/api/map/user_characters` | `MapAPIController:user_characters` | 270 | **Deprecated** |
| GET | `/api/map/acls` | `MapAccessListAPIController:index` | 272 | |
| POST | `/api/map/acls` | `MapAccessListAPIController:create` | 273 | |
| GET | `/api/maps/:map_identifier/duplicate` (POST) | `MapAPIController:duplicate_map` | 292 | |
| GET | `/api/maps/:map_identifier/export` | `MapAPIController:export_map` | 295 | |
| POST | `/api/maps/:map_identifier/import` | `MapAPIController:import_map` | 296 | |
| PATCH | `/api/maps/:map_identifier/connections` | `MapConnectionAPIController:update` | 298 | bulk update |
| DELETE | `/api/maps/:map_identifier/connections` | `MapConnectionAPIController:delete` | 299 | bulk delete |
| DELETE | `/api/maps/:map_identifier/systems` | `MapSystemAPIController:delete_batch` | 300 | |
| CRUD | `/api/maps/:map_identifier/systems` | `MapSystemAPIController` (index, show, create, update, delete) | 301 | |
| CRUD | `/api/maps/:map_identifier/connections` | `MapConnectionAPIController` (param `id`) | 303–305 | |
| CRUD | `/api/maps/:map_identifier/structures` | `MapSystemStructureAPIController` (except new/edit) | 307 | |
| GET | `/api/maps/:map_identifier/structure-timers` | `MapSystemStructureAPIController:structure_timers` | 308 | |
| CRUD | `/api/maps/:map_identifier/signatures` | `MapSystemSignatureAPIController` (except new/edit) | 309 | |
| POST | `/api/maps/:map_identifier/signatures/:id/link` | `MapSystemSignatureAPIController:link` | 310 | |
| DELETE | `/api/maps/:map_identifier/signatures/:id/link` | `MapSystemSignatureAPIController:unlink` | 311 | |
| GET | `/api/maps/:map_identifier/user-characters` | `MapAPIController:show_user_characters` | 312 | |
| GET | `/api/maps/:map_identifier/tracked-characters` | `MapAPIController:show_tracked_characters` | 313 | |

### 1.3 Webhook management — `/api/maps/:map_identifier` (`:api_webhooks`)

Requires `WANDERER_WEBHOOKS_ENABLED=true` (plugs `CheckWebhooksDisabled`,
`lib/wanderer_app_web/controllers/plugs/check_webhooks_disabled.ex`).

| Method | Path | Controller:action | Line |
|---|---|---|---|
| GET | `/api/maps/:map_identifier/events` | `MapEventsAPIController:list_events` | 320 |
| PUT | `/api/maps/:map_identifier/webhooks/toggle` | `MapAPIController:toggle_webhooks` | 323 (static route must precede resource routes) |
| CRUD | `/api/maps/:map_identifier/webhooks` | `MapWebhooksAPIController` (except new/edit) | 326 |
| POST | `/api/maps/:map_identifier/webhooks/:id/rotate-secret` | `MapWebhooksAPIController:rotate_secret` | 327 |

### 1.4 SSE

| Method | Path | Controller:action | Pipeline | Line |
|---|---|---|---|---|
| GET | `/api/maps/:map_identifier/events/stream` | `Api.EventsController:stream` | `:api_sse` | 282 |

Details in §3.

### 1.5 Other API routes

| Method | Path | Controller:action | Pipeline | Line | Notes |
|---|---|---|---|---|---|
| GET | `/api/characters/` | `CharactersAPIController:index` | `[:api, :api_character]` | 336 | Gated by `WANDERER_CHARACTER_API_DISABLED` |
| GET | `/api/acls/:id` | `MapAccessListAPIController:show` | `[:api, :api_acl]` | 342 | Bearer = ACL api key |
| PUT | `/api/acls/:id` | `MapAccessListAPIController:update` | `[:api, :api_acl]` | 343 | |
| POST | `/api/acls/:acl_id/members` | `AccessListMemberAPIController:create` | `[:api, :api_acl]` | 344 | |
| PUT | `/api/acls/:acl_id/members/:member_id` | `AccessListMemberAPIController:update_role` | `[:api, :api_acl]` | 345 | |
| DELETE | `/api/acls/:acl_id/members/:member_id` | `AccessListMemberAPIController:delete` | `[:api, :api_acl]` | 346 | |
| GET | `/api/common/system-static-info` | `CommonAPIController:show_system_static` | `[:api]` | 351 | No auth beyond `:api` |
| POST | `/route/findClosest` | `RouteBuilderController:find_closest` | `[:api]` | 356 | Proxies to external route-builder service; **no map auth** |
| GET | `/api/openapi` | `OpenApiSpex.Plug.RenderSpec` | `:api_spec` | 361 | Legacy spec |
| GET | `/api/openapi-complete` | `OpenApiSpex.Plug.RenderSpec` | `:api_spec_combined` | 367 | Legacy + v1 |
| GET | `/api/v1/open_api` | `OpenApiSpex.Plug.RenderSpec` | `:api_spec_v1` | 373 | AshJsonApi spec, **bypasses auth** |

### 1.6 Versioned experimental API — `/api/versioned`

`lib/wanderer_app_web/router.ex:590–595` forwards `/api/versioned/*` to
`WandererAppWeb.ApiRouter` (`lib/wanderer_app_web/api_router.ex`), a hand-rolled
version-aware router driven by structured `RouteSpec`s in
`lib/wanderer_app_web/api_router/routes.ex` (581 lines).

- Matching is done in Elixir at runtime (`ApiRouter.call/2`, line 20), not by
  Phoenix routing; unmatched requests get a JSON 404 with "suggested routes"
  (`send_enhanced_not_found_error/2`, line 126).
- Deprecation/sunset headers are emitted for deprecated versions
  (`add_deprecation_warnings/2`, line 101).
- **Important:** the controllers behind these routes
  (`MapAPIController:index_v1/show_v1/...` at
  `lib/wanderer_app_web/controllers/map_api_controller.ex:17–154`) are
  **stubs returning hardcoded placeholder JSON** (`"Test Map"`, fake bulk
  results). `MapSystemAPIController` and `MapWebhooksAPIController` `_v1`
  actions delegate to the real legacy actions. This surface is explicitly
  labelled "experimental" (router.ex:588) and must not be treated as a real API.

### 1.7 JSON:API v1 — `/api/v1`

`lib/wanderer_app_web/router.ex:602–626`:

| Method | Path | Handler | Line |
|---|---|---|---|
| GET | `/api/v1/maps/:map_id/systems_and_connections` | `Api.MapSystemsConnectionsController:show` | 606–608 |
| * | `/api/v1/*` (everything else) | `forward "/"` → `WandererAppWeb.ApiV1Router` (AshJsonApi router) | 625 |

AshJsonApi generates **flat** routes only (e.g. `/api/v1/map_systems?filter[map_id]=...`);
nested routes like `/api/v1/maps/{id}/systems` are intentionally not generated
(see the comment block at router.ex:614–621). Full resource list in §2.

### 1.8 Browser / public pages

| Method | Path | Handler | Pipeline | Line |
|---|---|---|---|---|
| GET | `/welcome` | `BlogController:index` | `[:browser, :blog, :redirect_if_user_is_authenticated]` | 404 |
| GET | `/contacts/` | `BlogController:contacts` | `[:browser, :blog]` | 409 |
| GET | `/changelog/` | `BlogController:changelog` | `[:browser, :blog]` | 414 |
| GET | `/news/:slug`, `/news/` | `BlogController:show/list` | `[:browser, :blog]` | 419–420 |
| GET | `/license/` | `BlogController:license` | `[:browser, :blog]` | 425 |
| GET | `/swaggerui/v1`, `/swaggerui/legacy`, `/swaggerui/` | SwaggerUI (3 spec docs) | `[:browser, :api_spec]` | 432–474 |
| GET | `/auth/signout` | `AuthController:signout` | `:browser` | 501 |
| GET | `/auth/:provider` | `AuthController:request` (Ueberauth, EVE Online) | `:browser` | 502 |
| GET | `/auth/:provider/callback` | `AuthController:callback` | `:browser` | 503 |
| GET | `/` | `RedirectController:redirect_authenticated` | `:browser` | 541 |
| GET | `/last` | `MapsController:last` (redirect to user's last map or `/maps`) | `:browser` | 542 |

### 1.9 Admin — `/admin` (Basic auth + session)

`pipe_through :browser` + `:admin_bauth`, then `live_session :admin` with
`on_mount` `{UserAuth, :ensure_authenticated}`, `{UserAuth, :ensure_admin}`, `Nav`
(router.ex:509–533):

| Path | LiveView | Line |
|---|---|---|
| `/admin/` | `AdminLive:index` | 519 |
| `/admin/invite` | `AdminLive:add_invite_link` | 520 |
| `/admin/maps` | `AdminMapsLive:index` | 521 |
| `/admin/maps/:id/edit` | `AdminMapsLive:edit` | 522 |
| `/admin/maps/:id/acls` | `AdminMapsLive:view_acls` | 523 |
| `/admin/characters` | `AdminCharactersLive:index` | 524 |
| `/admin/errors` | ErrorTracker dashboard (`ensure_admin`) | 527 |

### 1.10 Authenticated LiveViews — `/` (`live_session :authenticated`)

`on_mount`: `{UserAuth, :ensure_authenticated}`, `WandererAppWeb.Nav`
(router.ex:544–572):

| Path | LiveView : action | Line |
|---|---|---|
| `/access-lists/new` | `AccessListsLive:create` | 549 |
| `/access-lists/:id/edit` | `AccessListsLive:edit` | 550 |
| `/access-lists/:id/add-members` | `AccessListsLive:add_members` | 551 |
| `/access-lists/:id` | `AccessListsLive:members` | 552 |
| `/access-lists` | `AccessListsLive:index` | 553 |
| `/coming-soon` | `ComingLive:index` | 555 |
| `/tracking/:slug` | `CharactersTrackingLive:characters` | 556 |
| `/tracking` | `CharactersTrackingLive:index` | 557 |
| `/characters` | `CharactersPageLive:index` | 558 |
| `/characters/authorize` | `CharactersPageLive:authorize` | 559 |
| `/characters/:eve_id` | `CharacterProfileLive:show` | 560 |
| `/sponsors` | `SponsorsLive:index` | 561 |
| `/maps/new` | `MapsLive:create` | 562 |
| `/maps/:slug/edit` | `MapsLive:edit` | 563 |
| `/maps/:slug/settings` | `MapsLive:settings` | 564 |
| `/maps` | `MapsLive:index` | 565 |
| `/profile` | `ProfileLive:index` | 566 |
| `/profile/deposit` | `ProfileLive:deposit` | 567 |
| `/profile/subscribe` | `ProfileLive:subscribe` | 568 |
| `/:slug/audit` | `MapAuditLive:index` | 569 |
| `/:slug/characters` | `MapCharactersLive:index` | 570 |
| `/:slug` | `MapLive:index` | 571 |

Dev-only (`dev_routes` env, router.ex:575–583): `/dev/errors`, `/dev/dashboard`
(LiveDashboard).

---

## 2. AshJsonApi resources

All resources live in `lib/wanderer_app/api/` and are wired into
`WandererAppWeb.ApiV1Router` (`lib/wanderer_app_web/api_v1_router.ex`), which is
forwarded from `/api/v1`. Authorization model is uniform:

- **Trusted internal actors** (plain `User`/`Character`) bypass via
  `MapScoped.trusted()` (`lib/wanderer_app/api/policies/map_scoped.ex:11`).
- **Token actors** (`ActorWithMap`, `lib/wanderer_app/api/actor_with_map.ex`) are
  scoped by `MapScoped.in_token_map(path)` / `parent_in_token_map(path)` /
  `create_parent_in_token_map/2` / `create_map_matches_token` checks
  (`map_scoped.ex:12–18`), which compare the record's `map_id` against the map
  bound to the Bearer token.
- Some resources are hard-forbidden for token actors (`forbid_if always()` → 403):
  `user_activity`, `ship_type_info`, `map_state`, `user` (audit/reference data).

### 2.1 Exposed resources

| Resource file | JSON:API type | Base path | Routes | Filter/sort | Notes |
|---|---|---|---|---|---|
| `map.ex` | `maps` | `/maps` | `GET /maps/:slug` (`by_slug`) — `index :read` is **commented out** (map.ex:61) | ✅ | Core resource; `duplicate` route commented out (map.ex:67). Full attribute/relation set (~457 lines) |
| `map_system.ex` | `map_systems` | `/map_systems` | `GET /map_systems/:id`, `GET /map_systems` | ✅ | Scoped `[:map_id]` |
| `map_connection.ex` | `map_connections` | `/map_connections` | `GET /map_connections/:id`, `GET /map_connections` | ✅ | |
| `map_character_settings.ex` | `map_character_settings` | `/map_character_settings` | `GET /:id`, `GET` index | ✅ | Character tracking settings |
| `map_access_list.ex` | `map_access_lists` | `/map_access_lists` | `GET /:id`, index, `GET /by_map/:map_id`, `GET /by_acl/:acl_id` (lines 56–57) | ✅ | Join map↔ACL |
| `access_list.ex` | `access_lists` | `/access_lists` | `GET /:id`, index | ✅ | |
| `access_list_member.ex` | `access_list_members` | `/access_list_members` | `GET /:id`, index | ✅ | |
| `map_user_settings.ex` | `map_user_settings` | `/map_user_settings` | `GET /:id`, index | — | |
| `map_system_structure.ex` | `map_system_structures` | `/map_system_structures` | `GET /:id`, index, `GET /active` (`all_active`), `GET /by_system/:system_id` (lines 91–99) | ✅ | |
| `map_system_signature.ex` | `map_system_signatures` | `/map_system_signatures` | `GET /:id`, index (read+delete only per comment, map_system_signature.ex:15) | ✅ | |
| `map_default_settings.ex` | `map_default_settings` | `/map_default_settings` | `GET /:id` only (no index) | — | |
| `map_system_comment.ex` | `map_system_comments` | `/map_system_comments` | `GET /:id`, index, `GET /by_system/:system_id` (line 47) — **read-only** (comment at map_system_comment.ex:15–17) | — | Create/destroy are code-interface only (trusted actors) |
| `map_subscription.ex` | `map_subscriptions` | `/map_subscriptions` | `GET /:id`, index | ✅ | Billing/plan data |
| `user_activity.ex` | `user_activities` | `/user_activities` | `GET /:id`, index | ✅ | **403 for token actors** (audit log, user_activity.ex:19–27) |
| `ship_type_info.ex` | `ship_type_info` | — | **No routes** (ship_type_info.ex:47–49) | — | Internal reference data; `forbid_if always()` |
| `map_state.ex` | `map_states` | — | **No routes** (map_state.ex:47–49) | — | Internal map lifecycle state; forbidden for tokens |
| `user.ex` | `users` | — | **No routes** (user.ex:53–55) | ✅ | Sensitive; internal only |

### 2.2 Resources **without** JSON:API exposure

`map_solar_system.ex`, `map_solar_system_jumps.ex` (ESI solar-system cache +
jump edges, `map_solar_system_jumps.ex:33–42` upsert/create), `map_ping.ex`,
`map_webhook_subscription.ex`, `map_discord_notification.ex`, `character.ex`
(no `json_api` block — characters are managed through the legacy
`/api/characters` and map-scoped endpoints), `invite.ex`, and others.

### 2.3 Custom (non-Ash) v1 endpoint

`GET /api/v1/maps/:map_id/systems_and_connections` —
`lib/wanderer_app_web/controllers/api/map_systems_connections_controller.ex`:
returns systems **and** connections for a map in one response (convenience
endpoint mirroring the legacy combined fetch). OpenAPI-spec'd via
`OpenApiSpex.ControllerSpecs`.

### 2.4 Query features

Resources with `derive_filter?(true)` / `derive_sort?(true)` support
`?filter[...]` and `?sort[...]` query params through AshJsonApi. Includes are
declared per resource (e.g. `map_system_comment` includes `:system`,
`:character`; `map_subscription` includes `:map`; `user` includes `:characters`).
Pagination defaults come from `ash_pagify_options` where defined
(e.g. `user_activity.ex:29–34`, default limit 15).

---

## 3. Server-Sent Events

### 3.1 Endpoint

- **Route:** `GET /api/maps/:map_identifier/events/stream`
  (`router.ex:282`), pipeline `:api_sse`.
- **Controller:** `lib/wanderer_app_web/controllers/api/events_controller.ex`
  (`Api.EventsController:stream`). Responds with `text/event-stream`; auth is
  the map API key via `CheckMapApiKey` (Bearer header), plus
  `CheckSseDisabled` (503 when `WANDERER_SSE_ENABLED=false`,
  `plugs/check_sse_disabled.ex`) and `CheckMapSubscription`.
- **Per-map SSE toggle:** maps can disable SSE individually
  (`WandererApp.Api.Map.toggle_sse/2`, used in `maps_live.ex:241`).

### 3.2 Event taxonomy

Defined in `lib/wanderer_app/external_events/event.ex` (mirrored in the
OpenAPI enum at `map_events_api_controller.ex:21–32`):

| Group | Types |
|---|---|
| Systems | `add_system`, `deleted_system`, `system_metadata_changed`, `system_renamed` |
| Signatures | `signature_added`, `signature_removed`, `signatures_updated` |
| Connections | `connection_added`, `connection_removed`, `connection_updated` |
| Characters | `character_*` (tracked-character updates) |
| ACL | `acl_member_*` (member added/removed/role changed) |
| Rally points | `rally_point_*` |
| Kills | `map_kill` |

`lib/wanderer_app/external_events/event_filter.ex` implements client-supplied
event-type filtering for a stream connection.

### 3.3 Delivery architecture

Two independent GenServer pipelines (internal Phoenix.PubSub for LiveViews is
separate and unaffected — see `map_event_relay.ex:5–7`):

1. **`MapEventRelay`** (`lib/wanderer_app/external_events/map_event_relay.ex`)
   - Per-map ETS ring buffer keyed by ULID; **10-minute retention**, cleanup
     every 2 minutes (lines 25–26).
   - Provides `get_events_since/2` for **backfill on reconnect** (line 32 ff.).
   - Fans out to `SseStreamManager.broadcast_event/2` and
     `WebhookDispatcher.dispatch_event/2` (line 160).
2. **`SseStreamManager`** (`lib/wanderer_app/external_events/sse_stream_manager.ex`)
   - Tracks connections as `%{map_id => %{api_key => [%{pid, event_filter, connected_at}]}}`
     (lines 8–13).
   - Enforces per-map **connection limits**, cleans stale pids every 5 minutes
     (line 19).
3. **`WebhookDispatcher`** (`external_events/webhook_dispatcher.ex`) — HTTP
   POST delivery to subscription URLs with retry loop (sleep-based, line ~377);
   gated by `WANDERER_WEBHOOKS_ENABLED`.
4. **Discord delivery** — `external_events/discord/` (worker supervisor,
   rate-limited embed formatting, HTTP client seam) for
   `MapDiscordNotification` channels; encryption at rest for webhook URLs
   (`map_discord_notification.ex:6`).

### 3.4 Event history endpoint

`GET /api/maps/:map_identifier/events` (`MapEventsAPIController:list_events`,
router.ex:320) reads the same ring buffer for polling/backfill clients
(ULID-ordered, 10-minute window).

---

## 4. LiveViews

`lib/wanderer_app_web/live/` contains **50 `.ex` files**: 17 LiveViews, 1
`Nav` on_mount module, and 32 component/handler modules.

### 4.1 LiveView inventory

| LiveView | Path | Route(s) | Lines |
|---|---|---|---|
| `MapLive` | `map/map_live.ex` | `/:slug` | 118 |
| `MapsLive` | `maps/maps_live.ex` | `/maps`, `/maps/new`, `/maps/:slug/edit`, `/maps/:slug/settings` | 961 |
| `MapCharactersLive` | `map/map_characters_live.ex` | `/:slug/characters` | 277 |
| `MapAuditLive` | `map/map_audit_live.ex` | `/:slug/audit` | 163 |
| `AccessListsLive` | `access_lists/access_lists_live.ex` | `/access-lists*` | 652 |
| `CharactersPageLive` | `characters/characters_page_live.ex` | `/characters`, `/characters/authorize` | 69 (delegator) |
| `CharactersLive` | `characters/characters_live.ex` | (via delegator) | — |
| `PageCharactersLive` | `characters/page_characters_live.ex` | (via delegator) | — |
| `CharactersTrackingLive` | `characters/characters_tracking_live.ex` | `/tracking`, `/tracking/:slug` | 202+ |
| `CharacterProfileLive` | `character_profile/character_profile_live.ex` | `/characters/:eve_id` | 139 |
| `ProfileLive` | `profile/profile_live.ex` | `/profile`, `/profile/deposit`, `/profile/subscribe` | — |
| `SponsorsLive` | `sponsors/sponsors_live.ex` | `/sponsors` | — |
| `ComingLive` | `coming_live.ex` | `/coming-soon` | — |
| `ServerStatusLive` | `server_status_live.ex` | (embedded component) | — |
| `AdminLive` | `admin/admin_live.ex` | `/admin/`, `/admin/invite` | 355 |
| `AdminMapsLive` | `admin/admin_maps_live.ex` | `/admin/maps*` | — |
| `AdminCharactersLive` | `admin/admin_characters_live.ex` | `/admin/characters` | — |

Supporting modules: `map/map_event_handler.ex` (375 lines, dispatcher),
`map/event_handlers/*` (10 handlers: core 759, signatures 474, routes 414,
characters 371, systems 353, connections, structures, pings, kills, comments,
activity), `maps/components/*` (subscriptions 741, notifications 629, card
variants 379, settings tabs, balance, license, donators), `map/components/*`
(map_picker, map_loader, map_refresh, map_characters, subscription,
user_activity_item), `access_lists/components/acl_member.ex`, `nav.ex`.

### 4.2 Data-loading patterns (key LiveViews)

All data loading is **server-side in `mount`/`handle_params`** — there is no
client-side data fetching anywhere; the SPA gap (§5) is therefore about
replacing this logic with REST/SSE calls.

- **`MapLive`** (`map/map_live.ex`, 118 lines): `mount` requires
  `current_user` in assigns; loads the map via
  `WandererApp.MapRepo.get_by_slug_with_permissions/2`, then delegates
  initialization to the event-handler chain
  (`map/event_handlers/map_core_event_handler.ex`, 759–881 lines) which loads
  systems, connections, characters, signatures, structures, routes, pings,
  kills etc. and subscribes to Phoenix.PubSub topics for incremental updates.
  Real-time mutations arrive as `handle_event`/`handle_info` messages routed
  through `map_event_handler.ex`; every client-supplied id is re-validated by
  `WandererAppWeb.HandlerAuth` (`lib/wanderer_app_web/handler_auth.ex`) which
  returns `:not_found` for out-of-scope records to avoid existence leaks.
- **`MapsLive`** (`maps/maps_live.ex`, 961 lines): loads the user's characters
  (`WandererApp.Api.Character.active_by_user/1`, line 25) and available maps;
  map creation via `AshPhoenix.Form.for_create(Map, :new)` (line 103); API-key
  regeneration (`update_api_key`, line 232), SSE toggle (line 241), map update
  (line 591), soft-delete (`mark_as_deleted!`, line 646), options update via
  `MapRepo.update_options` (line 718), ACL assignment (`update_acls`, line 544),
  export settings + form data (lines 138–140), Discord notification status
  topic subscription (line 185).
- **`MapCharactersLive`** (`map/map_characters_live.ex`): permission gate
  `Maps.check_user_can_edit_map/2` (line 15); loads tracked characters;
  **polls every 30 s** (`@refresh_interval :timer.seconds(30)`, line 8).
- **`MapAuditLive`** (`map/map_audit_live.ex`): permission gate + subscription
  check; streams activity into a `stream(:activity, [])` with pagination
  (25/page) and period filter (`1H` default).
- **`AccessListsLive`** (`access_lists/access_lists_live.ex`, 652 lines):
  loads user characters (`Character.active_by_user`, line 12) and ACLs
  (`WandererApp.Acls.get_available_acls/1`, line 19;
  `lib/wanderer_app/acls.ex:4–11`); members paginated at 50/page
  (`@members_per_page`, line 8); broadcasts ACL changes via
  `AclEventBroadcaster`.
- **`CharactersTrackingLive`** (`characters/characters_tracking_live.ex`):
  loads all available maps for the user (line 10), subscribes/unsubscribes to
  a selected map's PubSub topic when `:characters` action params change
  (`maybe_unsubscribe_from_map/1`, line 30).
- **`CharacterProfileLive`** (`character_profile/character_profile_live.ex`):
  loads a single character by EVE id (`load_character/1`), renders description
  HTML, owner check against `current_user`.
- **`CharactersPageLive`** (`characters/characters_page_live.ex`): thin
  delegator that picks `CharactersLive` or `PageCharactersLive` based on the
  `WANDERER_LEGACY_CHARACTERS_PAGE_ENABLED` flag (`.env.example:13`) and
  forwards `mount`/`handle_params`/`handle_event`/`handle_info`/`terminate`.

### 4.3 Shared authorization helper

`WandererAppWeb.HandlerAuth` (`lib/wanderer_app_web/handler_auth.ex`) — used by
every LiveView event handler to verify client-supplied UUIDs belong to the
in-scope map/user; deliberately returns `:not_found` (not `:unauthorized`) for
cross-context ids (moduledoc, lines 14–16).

---

## 5. Gap matrix for a React SPA

Feature-by-feature comparison of what the current app does (LiveView + legacy
API + AshJsonApi v1) versus what a `nova-frontend/` SPA would need.

| # | Feature | Current implementation | SPA-ready API? | Gap |
|---|---|---|---|---|
| 1 | **Browser session auth** | Cookie session (`_wanderer_app_key`), Ueberauth EVE SSO, `UserAuth` on_mount hooks | ❌ | No `:spa_session` pipeline; no JSON login/logout/token-issuing endpoints; CSRF (`protect_from_forgery`) is cookie-scoped. Need a token-issuing endpoint or CORS+cookie strategy (§6.5) |
| 2 | **Map list / my maps** | `Maps.get_available_maps/1` (LiveView-only); legacy `/api/map/*` needs a *specific* map's key; v1 `maps` index is commented out (`map.ex:61`) | ⚠️ | No "list maps visible to me" endpoint. v1 `MapAPIController.index_v1` is a **stub** (`map_api_controller.ex:17–26` returns empty list) |
| 3 | **Map detail by slug** | `MapLive` + `MapRepo.get_by_slug_with_permissions/2`; v1 `GET /api/v1/maps/:slug` exists | ✅ | Minor: permissions filtering is LiveView-side; verify v1 `by_slug` applies same policy |
| 4 | **Map CRUD (create/edit/delete/duplicate)** | LiveView forms (AshPhoenix.Form) + legacy `POST /api/maps/:id/duplicate`; v1 map create/update stubbed | ⚠️ | `create_v1`/`update_v1`/`delete_v1`/`bulk_*_v1` in `map_api_controller.ex` are placeholder stubs. Real CRUD must go through AshJsonApi `maps` resource (needs `index`/write routes enabled) or legacy endpoints |
| 5 | **Systems CRUD** | Legacy `resources "/systems"` (router.ex:301) + v1 `map_systems` (read) + combined `systems_and_connections` | ✅ | Legacy is map-key auth'd; v1 is filter-based. Both usable |
| 6 | **Connections CRUD** | Legacy `resources "/connections"` + bulk patch/delete (router.ex:298–299) + v1 `map_connections` | ✅ | Same as above |
| 7 | **Structures / signatures** | Legacy CRUD (router.ex:307–311) + v1 read (+delete for signatures) | ✅ | Signature *create* is v1 read/delete only; use legacy for writes |
| 8 | **Character tracking** | `MapCharactersLive` (30 s poll) + `map_character_settings` v1 read-only | ⚠️ | v1 exposes read only; tracking on/off is a LiveView event. Need write endpoint or legacy equivalent |
| 9 | **Real-time updates** | Phoenix.PubSub → LiveView (internal); SSE `/events/stream` (external, map-key auth) | ✅ | SSE works for SPA with Bearer key; but `EventSource` cannot set headers → token must move to query param (server change) or use fetch-stream polyfill |
| 10 | **ACL management** | `AccessListsLive` + legacy `/api/acls/*` (ACL-key auth) + v1 read | ⚠️ | Legacy ACL endpoints authenticate with the **ACL's own api key**, not a user session; SPA user-facing ACL management needs session-auth'd endpoints |
| 11 | **User profile / balance / subscription** | `ProfileLive` (deposit/subscribe via Appzi) | ❌ | No API for profile, balance, deposits, subscription state. `map_subscriptions` v1 is read-only billing data |
| 12 | **User characters / EVE SSO authorize** | `CharactersPageLive` + browser OAuth flow + `/api/characters` (character-API-key gated) | ⚠️ | OAuth redirect flow is browser-cookie based; SPA needs redirect-back handling. `/api/characters` requires its own key, not user auth |
| 13 | **Map settings / options** | `MapsLive` settings tabs (general/common/bots/public-api/import-export/access-lists) via `MapRepo.update_options` | ⚠️ | Partially via legacy `export`/`import` + `map_default_settings` v1 read; most option writes are LiveView-only |
| 14 | **Webhooks management** | Legacy `/api/maps/:id/webhooks*` (map-key auth) | ✅ | Fully API-able already |
| 15 | **Notifications (Discord etc.)** | `map_notifications_component` (741-line subscription component), PubSub status topics | ❌ | LiveView-only; no REST surface |
| 16 | **Audit / activity feed** | `MapAuditLive` + legacy `/api/map/audit` + v1 `user_activities` (token-forbidden) | ⚠️ | Legacy audit endpoint exists; v1 blocks token actors deliberately |
| 17 | **Route finding** | `POST /route/findClosest` (proxies external service) | ✅ | Already JSON, no map auth |
| 18 | **Admin** | `/admin` LiveViews + Basic auth | ❌ | Out of SPA scope most likely; keep LiveView |
| 19 | **OpenAPI docs** | `/api/openapi`, `/api/openapi-complete`, `/api/v1/open_api`, SwaggerUI at `/swaggerui*` | ✅ | SPA can codegen clients from these specs |
| 20 | **Health checks** | Empty `scope "/api"` block (router.ex:380–382) — **no actual health route defined** | ❌ | Add `/health` or similar for SPA/deploy tooling |

### Summary of the biggest gaps

1. **Auth for a first-party SPA** — everything user-facing today rides on the
   cookie session + LiveSocket; the public API is keyed by *map* or *ACL*
   tokens, not users. A `:spa_session`-style pipeline + token issuance is the
   prerequisite for rows 1, 2, 10–13, 15.
2. **Stubbed v1 controllers** — `/api/versioned` map CRUD returns fake data;
   do not build against it.
3. **SSE header auth** — `EventSource` limitation requires a query-param or
   cookie fallback for the stream endpoint.
4. **No health endpoint** despite the dedicated (empty) scope.

---

## 6. Authentication mechanisms

### 6.1 Browser session (LiveViews / public pages)

- Cookie store: `_wanderer_app_key`, signed, `same_site: "Lax"`,
  `max_age: 180 days` (`lib/wanderer_app_web/endpoint.ex:10–16`).
- LiveView sockets inherit the session: `connect_info: [session: @session_options]`
  (`endpoint.ex:18–19`).
- `WandererAppWeb.Plugs.SetUser` (router.ex:160) loads `current_user` into
  conn assigns for `:browser` routes.
- `WandererAppWeb.UserAuth` (`controllers/user_auth.ex`) provides
  `ensure_authenticated`, `ensure_admin`, `redirect_if_user_is_authenticated`
  as `on_mount` hooks and plugs; session key is `:user_id`
  (`put_session(:user_id, user_id)` in `auth_controller.ex:117`).
- Login is Ueberauth **EVE Online SSO**: `GET /auth/:provider` →
  `AuthController:request`, callback at `GET /auth/:provider/callback`
  (router.ex:499–504). Client credentials in `.env.example:5–8`
  (`EVE_CLIENT_ID/SECRET`, plus wallet variants).
- CSRF: `protect_from_forgery` in `:browser` pipeline (router.ex:98); dynamic
  CSP via `PlugContentSecurityPolicy` (router.ex:101) with per-scope src lists
  (router.ex:27–87).

### 6.2 Map API key (legacy `/api/map*`, SSE, webhooks)

- `WandererAppWeb.Plugs.CheckMapApiKey` (`controllers/plugs/check_map_api_key.ex`):
  validates `Authorization: Bearer <token>` against the map's stored API key /
  public API key.
- `WandererAppWeb.Plugs.AssignMapOwner`: loads the map for
  `:map_identifier` and assigns it (map owner context for downstream actions).
- `WandererAppWeb.Plugs.CheckMapSubscription`: gates paid/subscription features.
- Pipeline `:api_map` = the three above (router.ex:187–191); `:api_sse` adds
  `CheckApiDisabled` + `CheckSseDisabled` (router.ex:193–199).
- Keys are user-managed from the map settings UI (`public_api_tab.ex`) and can
  be regenerated (`MapAPIController` / `maps_live.ex:232`).

### 6.3 JSON:API v1 token auth (`/api/v1`)

- `WandererAppWeb.Plugs.CheckJsonApiAuth` (`controllers/plugs/check_json_api_auth.ex`):
  **token-only** — validates the Bearer token against the map's API key and
  builds an `ActorWithMap` (`lib/wanderer_app/api/actor_with_map.ex`: wraps
  `%{user, map}`) as the Ash actor. No session fallback.
- Enforcement is two-layered:
  1. Plug-level 401/403 before the request reaches Ash.
  2. **Ash policy layer** — `WandererApp.Api.Policies.MapScoped`
     (`lib/wanderer_app/api/policies/map_scoped.ex`): `InTokenMap`,
     `ParentInTokenMap`, `CreateParentInTokenMap`, `CreateMapMatchesToken`
     filter checks compare record `map_id`s to the token's map; trusted
     internal `User`/`Character` actors bypass entirely (moduledoc lines 3–8:
     a session `ActorWithMap{map: nil}` is explicitly **not** trusted and falls
     through to denying checks).
- A change layer `InjectMapFromActor` (`api/changes/inject_map_from_actor.ex`)
  injects `map_id` from the actor on create when absent.

### 6.4 ACL API key (`/api/acls/*`)

- `WandererAppWeb.Plugs.CheckAclApiKey` (`controllers/plugs/check_acl_api_key.ex`):
  Bearer token compared to `AccessList.api_key`; 404 if ACL missing, 401 if no
  key set (lines 21–37). Scope param comes from `params["id"]`/`params["acl_id"]`.

### 6.5 Admin & feature kill-switches

- **Admin:** HTTP Basic (`:admin_bauth`, router.ex:89–91,
  `WandererAppWeb.BasicAuth`) *plus* session `ensure_admin` on the live_session.
- **Kill-switch plugs** (all env-driven, see `.env.example:10–22`):
  - `CheckApiDisabled` → 403 "Public API is disabled" (`WANDERER_PUBLIC_API_DISABLED`)
  - `CheckSseDisabled` → 503 (`WANDERER_SSE_ENABLED`)
  - `CheckWebhooksDisabled` → 403 (`WANDERER_WEBHOOKS_ENABLED`)
  - `CheckCharacterApiDisabled` → 403 (`WANDERER_CHARACTER_API_DISABLED`)
- Rate limiting: `PhoenixDDoS` at the endpoint (`endpoint.ex:21`).

### 6.6 What a `:spa_session` pipeline would need (gap analysis)

No `:spa_session` pipeline exists today. To serve `nova-frontend/` from the
same domain (or a CORS-enabled origin) the following would be required:

1. **Session/token issuance endpoint** — e.g. `POST /api/session` exchanging
   the EVE SSO cookie session (or a new device-code flow) for a bearer JWT or
   a long-lived cookie; today `AuthController.callback` only does
   `put_session(:user_id, ...)` + redirect (auth_controller.ex:117).
2. **CS strategy** — either keep cookie+`protect_from_forgery` (requires the
   SPA to echo a CSRF token header; Phoenix's `X-CSRF-Token` works with
   `fetch`), or move to pure bearer tokens and drop forgery protection for the
   SPA scope. Mixing both on one pipeline is the main complexity source.
3. **CORS** — `Plug.Corsica` plug for a separate-origin SPA; currently absent
   (CSP `connect-src` lists only `'self'` + analytics, router.ex:70–76).
4. **Ash actor bridge** — user-session requests must produce a trusted
   `User`/`Character` actor (the bypass path in `MapScoped`), *not* an
   `ActorWithMap`; the moduledoc warning about `ActorWithMap{map: nil}`
   (map_scoped.ex:6–8) shows this boundary is already load-bearing.
5. **SSE auth** — `EventSource` can't send headers; the stream endpoint needs
   a `?api_key=`/`?token=` query fallback or cookie auth for SPA clients.
6. **LiveView coexistence** — `live_session :authenticated` and the new API
   scopes must share `SetUser`/session semantics so a user logged into the SPA
   is also authenticated for the LiveView app (same cookie) — feasible, but
   logout (`/auth/signout`) must clear both.

---

## Appendix A: Key file index

| Area | File |
|---|---|
| Main router | `lib/wanderer_app_web/router.ex` |
| AshJsonApi router | `lib/wanderer_app_web/api_v1_router.ex` |
| Versioned experimental router | `lib/wanderer_app_web/api_router.ex` + `api_router/routes.ex` |
| Endpoint (session/socket) | `lib/wanderer_app_web/endpoint.ex` |
| Session auth | `lib/wanderer_app_web/controllers/user_auth.ex`, `auth_controller.ex` |
| Map key auth | `lib/wanderer_app_web/controllers/plugs/check_map_api_key.ex`, `assign_map_owner.ex`, `check_map_subscription.ex` |
| v1 token auth | `lib/wanderer_app_web/controllers/plugs/check_json_api_auth.ex` |
| ACL key auth | `lib/wanderer_app_web/controllers/plugs/check_acl_api_key.ex` |
| Map-scoped policies | `lib/wanderer_app/api/policies/map_scoped.ex`, `api/actor_with_map.ex` |
| SSE | `lib/wanderer_app_web/controllers/api/events_controller.ex`, `lib/wanderer_app/external_events/{event,event_filter,sse_stream_manager,map_event_relay,webhook_dispatcher}.ex` |
| LiveView auth guard | `lib/wanderer_app_web/handler_auth.ex` |
| Permissions model | `lib/wanderer_app/permissions.ex` (bitmask roles: viewer/member/manager/admin/owner) |
| Env flags | `.env.example` |