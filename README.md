# EVE Nova

A modern, self-hostable mapper for **EVE Online** — a ground-up frontend rebuild of [Wanderer](https://wanderer.ltd/) with one goal: **full feature parity with Wanderer, wormhole mapping first.** The proven Elixir/Phoenix + Ash backend is kept as-is; the legacy UI is replaced by a new React single-page app.

> **Status:** 🚧 Early, active development. Backend API, EVE SSO and the SPA shell are deployed and working. The interactive wormhole map is next on the roadmap.

| Sign in (live) | Wormhole map (design target) |
| :---: | :---: |
| ![EVE Nova sign-in screen](docs/screenshots/login.png) | ![EVE Nova wormhole map canvas](docs/screenshots/map-canvas-demo.png) |

*Left: the current sign-in screen, served by the deployed SPA. Right: design mockup of the interactive map — a wormhole chain (C1→C6) with statics, signatures, structures, tracked characters and jump-route highlighting. Under construction.*

## Why EVE Nova?

- **Full parity goal** — every Wanderer feature is tracked and targeted: maps, wormholes, signatures, structures, characters, routes, ACL, webhooks, real-time… (see the parity table below).
- **Wormhole-first map** — the canvas is built around J-space: wormhole classes C1–C6, statics, cosmic signatures, security-status colouring, chain filtering.
- **Modern frontend** — React 18 + Vite + TypeScript + Tailwind CSS v4 + react-flow, replacing the legacy LiveView/React hybrid UI.
- **Proven backend kept** — Ash resources, ESI character tracking, the jump-route builder, ACL and invitations all stay.
- **Real-time by design** — Server-Sent Events will stream map updates (systems, connections, signatures, characters) to every client.
- **Self-host friendly** — one `docker compose up` and you are running.
- **Multi-origin SSO** — the OAuth `redirect_uri` follows the origin you browse from; register each origin once and it just works.

## Feature parity with Wanderer

| Feature | Status | Where |
| --- | :---: | --- |
| EVE SSO login + browser session | ✅ done | Phase 3–4 |
| Character authorize / SSO bridge to SPA API | ✅ done | Phase 3 |
| Map list ("my maps") + map detail by slug | ✅ done | Phase 3 |
| OpenAPI specs / Swagger UI | ✅ done | upstream |
| Interactive map canvas (react-flow, pan/zoom) | 🚧 next | Phase 5 |
| System & connection graph, class colours (HS/LS/NS, C1–C6, Pochven, Zarzakh) | 🚧 | Phase 5 |
| Wormhole connections + known statics | 🚧 | Phase 5 |
| Cosmic signatures & structures markers | 🚧 | Phase 5 + 7 |
| Tracked character ship positions | 🚧 | Phase 5 + 7 |
| Map filters (security, wormhole class, signatures…) | 🚧 | Phase 5 |
| Real-time updates over SSE | 🚧 | Phase 6 |
| Structures & signatures CRUD UI | 🚧 | Phase 7 |
| Character tracking settings | 🚧 | Phase 7 |
| ACL / access lists & invitations | 🚧 | Phase 8 |
| Map settings & options (general, common, bots, import/export) | 🚧 | Phase 8 |
| Jump routes & route finding UI | 🚧 | Phase 9 (route API already ✅) |
| Webhooks management | 🚧 | Phase 11 |
| Notifications (Discord etc.) | 🚧 | Phase 11 |
| Audit / activity feed | 🚧 | Phase 11 |
| Map CRUD (create / duplicate / delete) & import/export | 🚧 | Phase 12 |
| Health endpoint for deploy tooling | 🚧 | Phase 10 |
| Admin panel | 🔒 kept as LiveView | upstream |

## Roadmap

| Phase | Scope | State |
| :---: | --- | :---: |
| 0 | Repository setup, remotes, baseline | ✅ |
| 1 | Docker Compose stack "running inside" | ✅ |
| 2 | EVE Nova rebrand | ✅ |
| 3 | API audit + session-auth bridge (`/api/spa/*`) | ✅ |
| 4 | React SPA bootstrap + shell | ✅ |
| 5 | Interactive wormhole map canvas | 🚧 next |
| 6 | Real-time map events (SSE) | 🚧 |
| 7 | Structures, signatures & characters UI | 🚧 |
| 8 | ACL, invitations & map settings | 🚧 |
| 9 | Jump routes & route finding | 🚧 |
| 10 | Polish, health checks, CI hardening | 🚧 |
| 11 | Webhooks, notifications & audit feed | 🚧 |
| 12 | Map CRUD, import/export & parity sweep | 🚧 |

## Architecture

```
┌─────────    http     ┌───────────────────────────────┐
│ Browser │ ──────────► │ nova-web (Nginx, :3000)       │
└─────────             │  · React SPA (static bundle)  │
                        │  · /api  /auth  /live ────────┼──┐
                        └───────────────────────────────┘  │ same-origin
                                                            ▼ proxy
                        ┌──────────────────────────────────────────┐
                        │ nova-wanderer (Phoenix, :8000)           │
                        │  · Ash API + Ueberauth (EVE SSO)         │
                        │  · session cookie → /api/spa/* JSON      │
                        └────────┬───────────────────────┬─────────┘
                                 ▼                       ▼
                        ┌───────────────┐       ┌─────────────────────┐
                        │ nova-db       │       │ nova-route-builder  │
                        │ PostgreSQL 16 │       │ (jump-route calc)   │
                        └───────────────┘       └─────────────────────┘
```

The SPA is served by Nginx which reverse-proxies `/api`, `/auth` and `/live` to Phoenix. Because everything is same-origin from the browser's point of view, the Ueberauth session cookie works without any CORS configuration.

## Tech stack

| Layer | Tools |
| --- | --- |
| **Backend** *(upstream, kept)* | Elixir · Phoenix · Ash Framework · PostgreSQL · Ueberauth (EVE SSO) · SSE |
| **Frontend** *(new)* | React 18 · Vite 5 · TypeScript · Tailwind CSS v4 · shadcn/ui-style components · TanStack Query · react-router · react-flow (map) |
| **Infra** | Docker Compose — `nova-wanderer`, `nova-db`, `nova-route-builder`, `nova-web` |

## Quick start

### 1. Prerequisites

- Docker + Docker Compose
- An EVE Online developer application — [developers.eveonline.com/applications](https://developers.eveonline.com/applications)

### 2. Configure

```bash
git clone https://github.com/Antuto/EVE-Nova.git
cd EVE-Nova
cp wanderer-conf.env.example wanderer-conf.env
```

Fill in `wanderer-conf.env` (**never commit it** — it holds secrets):

- `WEB_APP_URL` — public origin of the SPA (SSO `redirect_uri` fallback)
- `SECRET_KEY_BASE` — at least 64 random bytes
- `CLOAK_KEY` / `FALLBACK_CLOAK_KEY` — base64-encoded 32-byte keys (`openssl rand -base64 32`)
- `EVE_CLIENT_ID` / `EVE_CLIENT_SECRET`

### 3. EVE application setup

On your application's page:

- **Callback URLs** — add `http://<origin>/auth/eve/callback` for **every** origin you will browse from (e.g. `http://localhost:3000/auth/eve/callback` and `http://192.168.1.4:3000/auth/eve/callback`). EVE requires an exact match (scheme + host + port + path).
- **Scopes** — enable at least:
  `esi-location.read_location.v1`, `esi-location.read_ship_type.v1`, `esi-location.read_online.v1`, `esi-ui.write_waypoint.v1`.
  Requesting a scope that is not enabled on the application returns `invalid_scope`.

### 4. Run

```bash
docker compose up --build -d
```

Open `http://localhost:3000` (or your configured origin) and sign in with EVE.

## Configuration

| Variable | Required | Description |
| --- | :---: | --- |
| `WEB_APP_URL` | ✅ | Public SPA origin; fallback for the SSO `redirect_uri` |
| `SECRET_KEY_BASE` | ✅ | Phoenix secret key base (≥ 64 bytes) |
| `CLOAK_KEY` | ✅ | AshCloak encryption key (base64, 32 bytes) |
| `FALLBACK_CLOAK_KEY` | ✅ | Previous Cloak key, used to decrypt older data |
| `EVE_CLIENT_ID` / `EVE_CLIENT_SECRET` | ✅ | EVE SSO application credentials |
| `EVE_DEFAULT_SCOPE` | — | Override the scopes requested at login (space-separated) |
| `EVE_WALLET_SCOPE` / `EVE_ADMIN_SCOPE` | — | Wallet / admin scope overrides |

> **Multi-origin SSO:** the `redirect_uri` is derived from the request's `Host` and `X-Forwarded-Proto` headers, so a single backend can serve several origins (localhost tunnel, LAN, …). Each origin's callback URL must be registered on the EVE application.

## Project structure

```
.
├── lib/                      # Phoenix backend
│   ├── wanderer_app/         #   Ash resources, ESI clients, SSO strategy
│   └── wanderer_app_web/     #   Router, controllers (incl. spa_controller)
├── nova-frontend/            # React SPA (Vite + TS + Tailwind v4)
│   ├── src/                  #   components, typed API client, hooks
│   └── Dockerfile            #   multi-stage node → nginx
├── docker/
│   └── nginx/nova.conf       # SPA serving + /api /auth /live proxy
├── docker-compose.yml
├── wanderer-conf.env.example
└── docs/                     # API audit, screenshots
```

## Development

### Frontend

```bash
cd nova-frontend
npm install
npm run dev        # Vite dev server; /api is proxied to the backend
```

### Backend

Standard Elixir tooling applies: `mix setup`, `mix phx.server` (requires a local PostgreSQL). The full upstream dev setup — devcontainer, nix flakes, migrations, seed data — is documented in the [Wanderer Community Edition repository](https://github.com/wanderer-industries/community-edition).

## Credits & license

- EVE Nova is a community rebuild of [Wanderer Community Edition](https://github.com/wanderer-industries/wanderer) by Wanderer Industries (MIT License, © 2024 Wanderer Industries). The backend is based on their work; the `nova-frontend` SPA is new.
- EVE Online, the ESI and all related trademarks are the property of CCP hf. EVE Nova is not affiliated with or endorsed by CCP Games.