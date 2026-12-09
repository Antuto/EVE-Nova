# EVE Nova

A modern, self-hostable mapper for **EVE Online** — a ground-up frontend rebuild of [Wanderer](https://wanderer.ltd/), pairing a brand-new React single-page app with the proven Elixir/Phoenix + Ash backend.

> **Status:** 🚧 Early, active development. The backend API, EVE SSO and the SPA shell are deployed and working; the interactive map canvas is next on the roadmap.

| Sign in (live) | Map view (design target) |
| :---: | :---: |
| ![EVE Nova sign-in screen](docs/screenshots/login.png) | ![EVE Nova map view mockup](docs/screenshots/map-vision.png) |

*Left: the current sign-in screen, served by the deployed SPA. Right: design mockup of the interactive map — under construction.*

## Why EVE Nova?

- **Modern frontend** — the legacy UI is replaced by a React 18 + Vite + TypeScript + Tailwind CSS v4 single-page app.
- **Proven backend kept** — Ash resources, ESI character tracking, the jump-route builder, ACL and invitations all stay as-is.
- **Real-time by design** — Server-Sent Events will stream map updates to every client (on the roadmap).
- **Self-host friendly** — one `docker compose up` and you are running.
- **Multi-origin SSO** — the OAuth `redirect_uri` follows the origin you browse from; register each origin once and it just works.

## Current status

| Area | State |
| --- | :---: |
| Docker Compose stack (API, Postgres, route builder, SPA) | ✅ deployed |
| EVE SSO login + session bridge to the SPA API | ✅ deployed |
| Session-scoped JSON API (`/api/spa/*`) | ✅ deployed |
| React SPA shell (login, map list, routing, dark theme) | ✅ deployed |
| Interactive map canvas (react-flow) | 🚧 next |
| Real-time map events (SSE) | 🚧 planned |
| Invitations / ACL / settings UI | 🚧 planned |

## Architecture

```
┌─────────┐    http     ┌───────────────────────────────┐
│ Browser │ ──────────► │ nova-web (Nginx, :3000)       │
└─────────┘             │  · React SPA (static bundle)  │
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
| **Frontend** *(new)* | React 18 · Vite 5 · TypeScript · Tailwind CSS v4 · shadcn/ui-style components · TanStack Query · react-router |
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