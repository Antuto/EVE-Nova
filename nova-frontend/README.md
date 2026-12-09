# EVE Nova — Frontend (SPA)

Modern React single-page app that replaces the legacy LiveView UI. It talks to
the Phoenix backend through a same-origin reverse proxy (Nginx), so the EVE SSO
session cookie works without any CORS setup.

## Stack

- **Vite** + **React 18** + **TypeScript**
- **Tailwind CSS v4** (via `@tailwindcss/vite`, CSS-based `@theme` config)
- **shadcn/ui** conventions (Button/Card in `src/components/ui`, `cn()` helper)
- **react-router** for client-side routing
- **TanStack Query** for data fetching / caching

## Layout

```
src/
  api/          typed client + contracts for /api/spa/* (SpaController)
  components/
    ui/         shadcn-style primitives (button, card, ...)
    layout/     app shell (sidebar + outlet)
    login-screen.tsx
  hooks/        use-session (whoami via /api/spa/session)
  routes/       home (maps list), map (reactflow placeholder — Phase 5)
  lib/utils.ts  cn() class merge
  App.tsx       session gate: loading / anonymous / error / authenticated
  main.tsx      providers + router
```

## API contract

The SPA consumes the session-authenticated endpoints added in
`lib/wanderer_app_web/controllers/spa_controller.ex`:

| Endpoint | Purpose |
| --- | --- |
| `GET /api/spa/session` | whoami (user + characters, no tokens) |
| `GET /api/spa/maps` | maps available to the user |
| `GET /api/spa/maps/:slug` | map + permission mask |
| `GET /api/spa/maps/:slug/graph` | systems + connections (map payload) |

All are authenticated by the Ueberauth browser session cookie. Unauthenticated
calls return `401` JSON, which the SPA turns into the login screen.

## Development

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api + /socket to :8000
npm run build    # type-check + production bundle in dist/
```

The dev server proxies `/api` and `/socket` to a locally running Phoenix
backend (`http://localhost:8000`).

## Production

Built and served by Nginx (see `../docker/nginx/nova.conf` and the `nova-web`
service in `../docker-compose.yml`), which proxies `/api`, `/auth` and `/live`
to the Phoenix backend on port 8000. The SPA is reachable at `:3000`.

### Auth note (EVE SSO)

The backend builds the SSO `redirect_uri` from `WEB_APP_URL`
(`WandererApp.Env.base_url/0`). For the SPA login flow to land the session
cookie on the SPA origin, set `WEB_APP_URL=http://localhost:3000` and register
`http://localhost:3000/auth/eve/callback` on
[developers.eveonline.com](https://developers.eveonline.com) for the client.