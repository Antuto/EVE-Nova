# EVE Nova — To-Do List

> Clone moderne de Wanderer (mapper EVE Online). Backend Elixir/Phoenix conservé,
> frontend remplacé par une SPA React moderne, le tout testable en Docker.
> **Objectif : parité complète avec Wanderer — le mapping de wormholes (J-space)
> au cœur : classes C1–C6, statics, signatures cosmiques, suivi de personnages.**

## Légende
- [ ] À faire · [~] En cours · [x] Terminé
- Chaque phase a un **Objectif** mesurable et un **Critère de fin**.

---

## Phase 0 — Initialisation du dépôt
**Objectif :** repo EVE-Nova opérationnel, connecté à GitHub, historique upstream préservé.
- [x] Cloner `wanderer-industries/wanderer` dans `D:\Projects\Wanderer`
- [x] Remote `upstream` → wanderer (mises à jour futures du backend)
- [x] Remote `origin` → `Antuto/EVE-Nova`
- [x] Commit initial + push baseline vers `origin/main`
- [x] Vérifier la config git (identité Antuto configurée, push OK)

## Phase 1 — Scaffold & Docker « marche dedans »
**Objectif :** l'application upstream tourne en local via `docker compose`, sans modification de code.
- [x] Créer `docker-compose.yml` (wanderer + postgres:16-alpine + eve-route-builder)
- [x] Créer `wanderer-conf.env.example` (WEB_APP_URL, SECRET_KEY_BASE, CLOAK_KEY, EVE_CLIENT_ID/SECRET)
- [x] Ajouter `wanderer-conf.env` au `.gitignore` (le vrai secret n'est jamais commité)
- [x] Dockerfile wanderer : build de l'image locale (au lieu de `wandererltd/community-edition:latest`)
- [x] `docker compose up` → app tourne sur `nova-docker` (ia@192.168.1.4), répond sur `:8000`
- [x] Migrations exécutées au boot (seeds ESI non requis pour démarrer)
- [~] **Critère de fin :** redirect SSO → `login.eveonline.com` OK (client_id + callback corrects) ; *login réel + carte = à confirmer par l'utilisateur dans un navigateur*
- [ ] Note : `priv/static/site.webmanifest` resté « Wanderer » dans l'image (couche cache Docker sur `COPY priv`) — cosmétique, à corriger avec un rebuild `--no-cache`

## Phase 2 — Rebranding EVE Nova
**Objectif :** l'instance locale porte l'identité EVE Nova (nom, titre, favicon, meta).
- [x] Renommer l'app : titre de page `· EVE Nova` (`root.html.heex`) — `config/mix.exs` inchangés volontairement (noms de modules/OTP)
- [x] Supprimer le Google Analytics upstream (`root.html.heex` + CSP `router.ex`)
- [x] `site.webmanifest` → name/short_name « EVE Nova »
- [ ] Favicon + logo EVE Nova (placeholder acceptable — à faire en polish Phase 7)
- [ ] Metadonnées og:title/description « EVE Nova » (optionnel)
- [x] NE PAS toucher aux modules Elixir — rebrand surface seulement
- [ ] **Critère de fin :** navigation + onglets affichent « EVE Nova » partout *(titre fait ; favicon restant)*

## Phase 3 — Audit API & pont d'authentification
**Objectif :** connaître 100 % de la surface API nécessaire à la SPA, et authentifier les utilisateurs navigateur via session cookie.
- [x] Inventaire des LiveViews → `docs/api-audit.md` §4 (17 LiveViews, tous server-side)
- [x] Inventaire des endpoints existants → `docs/api-audit.md` §1 (~90 routes, 14 pipelines, 3 générations d'API)
- [x] Matrice « besoin SPA vs endpoint existant » → `docs/api-audit.md` §5 (20 fonctionnalités comparées)
- [x] **Gaps confirmés par l'audit — implémentés côté backend (compilation à valider via build Docker) :**
  - [x] Pipeline `:spa_session` (`router.ex:246`) + plug `CheckSpaSession` : cookie Ueberauth → acteur Ash `User` **nu** de confiance (bypass `MapScoped.Trusted`), 401 JSON si non authentifié (jamais de redirect HTML)
  - [x] Endpoint « whoami » `GET /api/spa/session` (user + personnages, sans tokens sensibles)
  - [x] Endpoint « list my maps » `GET /api/spa/maps` (réutilise `Maps.get_available_maps/1`)
  - [x] Endpoint détail carte `GET /api/spa/maps/:slug` (+ mask de permissions via `Permissions.get_permissions/1`)
  - [x] Endpoint graphe `GET /api/spa/maps/:slug/graph` (systèmes + connexions + structures + données SDE statiques ; Phase 5)
  - [ ] Auth SSE : `EventSource` envoie les cookies same-origin → adapter l'endpoint SSE existant (auth clé map) OU ajouter un stream session *(Phase 6)*
  - [ ] Endpoint `/health` (scope vide réservé router.ex:380) *(Phase 10 healthchecks compose)*
  - [x] CORS : **non requis** — Nginx proxy `/api` vers `:8000` (same-origin côté navigateur)
- [ ] **À NE PAS utiliser :** `/api/versioned/*` (stubs retournant du faux data — audit §1.6)
- [ ] Mettre à jour `/api/openapi` et le documenter *(optionnel, après Phase 5)*
- [~] **Critère de fin :** un client navigateur avec session SSO peut appeler tous les endpoints requis — *code écrit, à valider par build + curl après rebuild distant*

## Phase 4 — Bootstrap SPA (`nova-frontend/`)
**Objectif :** coquille applicative moderne servie par Nginx, connectée au backend.
- [x] Créer `nova-frontend/` : Vite + React 18 + TypeScript + Tailwind v4 + fondation shadcn/ui (Button/Card, `cn()`)
- [x] Structure : `api/` (client typé `/api/spa` + contrats), `routes/`, `components/`, `hooks/`, `lib/`
- [x] Routage (react-router) : `/` (liste des cartes), `/map/:slug` (placeholder Phase 5), catch-all → `/`
- [~] Flux d'authentification : gate de session (loading/anonymous/error/authenticated) + bouton « Login with EVE » → `/auth/eve` ; *flux SSO complet = config `WEB_APP_URL` + callback :3000 à enregistrer chez EVE*
- [x] Client TanStack Query (`useSession`, `useQuery` cartes/graphe) + gestion erreurs/loading
- [x] Shell : sidebar (nav Maps/Structures/Characters/Routes/Settings), thème sombre EVE (`@theme` Tailwind v4), footer user + logout
- [x] `nova-frontend/Dockerfile` : build node:24 → nginx:1.27 (multi-stage, contexte = racine du repo)
- [x] `docker/nginx/nova.conf` : sert le SPA + proxy `/api` (SSE: no-buffer), `/auth`, `/live` vers `wanderer:8000`
- [x] Ajouter `nova-web` (:3000) au compose, réseau `frontend`
- [x] **Build local validé :** `npm install` + `npm run build` → `tsc` OK, bundle 242 kB (77 kB gzip)
- [x] **Shell déployé + servi :** `http://localhost:3000` → 200, title « EVE Nova », assets JS/CSS → 200, proxy `/api/spa/*` → backend (401 sans session) — validé via curl sur `nova-docker`
- [x] **Config SSO orientée SPA :** `WEB_APP_URL=http://192.168.1.4:3000` (origine LAN) posé sur `nova-docker`, conteneur recréé ; `redirect_uri` vérifié = `http://192.168.1.4:3000/auth/eve/callback`. *(Le cookie de session est lié à l'origine : le login atterrit sur l'origine LAN. Un `redirect_uri` dynamique pour le vrai dual-origin localhost+LAN = follow-up backend à testé côté user.)*
- [x] **`redirect_uri` dynamique (commit `d62e633c`) :** dérivé de l'origine de la requête (header `Host` + `X-Forwarded-Proto`, regex anti-injection, fallback `WEB_APP_URL`) — `localhost:8088` (tunnel), `192.168.1.4:3000` (LAN) et `:8000` (legacy) marchent tous les trois, à condition que le callback de chaque origine soit enregistré chez EVE. Le `redirect_uri` est mis en cache avec l'état d'auth et répété à l'échange de token (exigence OAuth2). `oauth.ex` utilise `put_new` pour ne plus écraser le `redirect_uri` explicite.
- [x] **ACTION USER :** enregistrer `http://192.168.1.4:3000/auth/eve/callback` sur [developers.eveonline.com](https://developers.eveonline.com) — *fait (le `redirect_uri` est accepté ; l'erreur a évolué vers `invalid_scope`)*
- [x] **Fix `invalid_scope` :** scope `esi-search.search_structures.v1` retiré des listes `default/wallet_scope/admin_scope` (`config/config.exs` + `config/runtime.exs`, commit `50a6c8bc`) — déployé et validé sur `nova-docker` : le `redirect_uri` SSO ne demande plus que `esi-location.read_location.v1 esi-location.read_ship_type.v1 esi-location.read_online.v1 esi-ui.write_waypoint.v1` (vérif `REMOVED (GOOD)`). Scopes surchargeables via `EVE_DEFAULT_SCOPE` / `EVE_WALLET_SCOPE` / `EVE_ADMIN_SCOPE`. *(Note : l'UI legacy `PageCharactersPage.tsx` propose encore ce scope en toggle — hors périmètre V1.)*
- [ ] **ACTION USER :** retester le login sur `http://192.168.1.4:3000`. Si un autre scope est refusé, cocher les scopes demandés dans l'enregistrement de l'app sur [developers.eveonline.com](https://developers.eveonline.com) (le SSO exige que chaque scope demandé soit activé côté app).
- [ ] **Critère de fin complet :** shell affiché dans un navigateur + login SSO fonctionnel + données réelles affichées *(shell déployé + config SSO prête + scope fix en cours de déploiement ; reste = re-test login user)*

## Phase 5 — Carte interactive (wormholes d'abord)
**Objectif :** la carte EVE Nova est fonctionnelle, wormhole-first, et aussi belle que l'original, en mieux.
- [x] Intégrer reactflow (`@xyflow/react@13.0.3`, ligne v12 API-compatible) dans `nova-frontend`
- [x] Backend : `/api/spa/maps/:slug/graph` étendu — données SDE statiques par système (`system_class`, `security`, `statics`, `effect_name`, … via `CachedInfo.get_system_static_info!`), `wormhole_type` sur les connexions, structures (`MapSystemStructure`) — commit `538fc627`
- [x] Rendu des systèmes solaires + connexions depuis `/api/spa/maps/:slug/graph` (nœuds/arêtes react-flow, nœud système personnalisé)
- [x] Couleurs fidèles au legacy : port de `getBackgroundClass` + valeurs hex canoniques (`src/lib/map-classes.ts`) — C1→C6, Thera, C13 shattered, Drifter, Pochven, Zarzakh, dégradé de sécurité (1.0→0.0), neutre en repli
- [x] Statics : badges dans le panneau de détail + statics SDE affichés par système ; connexions de wormholes colorées par type (wormhole/gate/bridge)
- [x] Marqueurs : structures (losange orange sur le nœud + liste dans le panneau), personnages suivis présents dans le système (session)
- [x] Pan/zoom/minimap/controls, recherche de système (dropdown + vol vers le nœud), centrage initial `fitView`
- [x] Filtres d'affichage : puces de classe (C1→C6, specials, HS/LS/NS) avec toggle ; masquage des nœuds + arêtes
- [x] Panneau de détail au clic : classe/sécurité/statut, effet, statics, structures, personnages, connexions (lifetime/masse/taille de navire)
- [x] Mode démo dev-only (`npm run dev` + `?demo=1`) : chaîne C2→C6 fictive avec vrais noms/statics SDE (`src/demo/`) — capture réelle du canvas dans `docs/screenshots/map-canvas-demo.png`
- [ ] **Reste (parity fine) :** signatures cosmiques en marqueurs dédiés, ligne pointillée or pour les statics, édition des statuts/labels depuis la carte (Phase 12), données réelles = seed SDE (`map_solar_system_v2`) à peupler
- [~] **Critère de fin :** chaîne de wormholes navigable avec les mêmes données que l'UI legacy — *canvas construit + validé en démo et buildé ; reste = données réelles (seed SDE + login EVE)*

## Phase 6 — Temps réel (SSE)
**Objectif :** les événements de la carte (destructions, mises à jour, pings) apparaissent en direct.
- [x] Client EventSource connecté au stream SSE via la session — nouvelle route `GET /api/spa/maps/:slug/events/stream` (pipeline `:spa_session`) + `SpaEventsController` (même format fil que `Api.EventsController`, clé client = `user:<id>` pour les limites `SseStreamManager`)
- [x] Gestion reconnexion + reprise après coupure : reconnexion auto `EventSource` + backfill via `last_event_id` (query param OU header `Last-Event-ID` rejoué par le navigateur) + keepalive 30 s
- [x] Intégration à la carte : tout événement invalide le query `map-graph` (rafraîchissement automatique) ; toasts pour les événements notables (system/connection/character/signature/kill)
- [x] Indicateur « Live / Connecting… / Offline » dans la toolbar de la carte (dot vert/jaune/gris)
- [ ] **Critère de fin :** un événement de test (ping ou destruction) apparaît en < 2 s sans rechargement *(code en place ; test E2E = données réelles + 2 clients, bloqué par seed vide / EVE SSO)*

## Phase 7 — Structures & Personnages
**Objectif :** pages structures et personnages complètes.
- [x] Backend : `GET /api/spa/structures` (toutes les structures des maps accessibles + liste des maps, `map_slug` par structure pour les deep links)
- [x] Page `/structures` : tableau (nom, type, système, map, owner+ticker, statut), recherche texte, filtre par map, lien vers la carte propriétaire
- [x] Page `/characters` (V1) : cartes des personnages suivis (présence, corp/alliance, système, navire) via la session
- [ ] Page détail structure : historique + localisation sur la carte *(parity fine, Phase 12)*
- [ ] Sheet personnage complet : props/implants/wallet (proxy ESI) *(parity fine, Phase 12)*
- [ ] Layer « personnages » sur la carte (marqueurs temps réel) *(dépend Phase 6 + trackers ESI)*
- [~] **Critère de fin :** parité fonctionnelle avec les pages legacy pour ces deux domaines — *V1 liste+localisation en place ; sheet complet et layer carte = Phase 12*

## Phase 8 — ACL, Invitations & Paramètres
**Objectif :** gestion complète de l'accès aux cartes et des préférences utilisateur.
- [ ] Page `/acl` : liste des accès, ajout/suppression, rôles
- [ ] Page invitations : générer/révoquer des invitations de carte
- [ ] Page `/settings` : préférences utilisateur (thème, options carte, notifications)
- [ ] **Critère de fin :** un utilisateur peut inviter un tiers, qui voit la carte après acceptation

## Phase 9 — Jump Routes
**Objectif :** calcul d'itinéraires intégré via eve-route-builder.
- [ ] UI de recherche de route (système départ → système arrivée)
- [ ] Appel au proxy backend → `eve-route-builder`
- [ ] Affichage de l'itinéraire sur la carte (surlignage des sauts)
- [ ] Cas limites : pas de route, route > N sauts, contraintes (lowsec, classe de système)
- [ ] **Critère de fin :** route Jita → Amarr affichée et surlignée sur la carte

## Phase 10 — Polish & durcissement
**Objectif :** qualité production-ready pour le déploiement local/test.
- [ ] Thème sombre EVE finalisé (palette, icônes, animations)
- [ ] États vides / chargement / erreur partout
- [ ] Responsive (desktop d'abord, mobile correct)
- [ ] Healthchecks dans compose, redémarrage auto
- [ ] **Sécurité deps SPA :** `npm audit` remonte react-router 6.x (high : open redirect / ReDoS — faible risque ici, pas de SSR + chemins contrôlés) et esbuild ≤0.24.2 (moderate — dev-server uniquement). Prévoir montée react-router → 7.18.7+ et vite → 8 (breaking) dans un commit dédié, puis revalider le build.
- [ ] Variables d'environnement documentées (README)
- [ ] Nettoyage : retirer les LiveViews devenues inutiles (ou les garder en backup `/legacy`)
- [ ] README EVE Nova : démarrage en 3 commandes
- [ ] **Critère de fin :** `git clone && cp .env.example ... && docker compose up` → app complète fonctionnelle

## Phase 11 — Webhooks, Notifications & Audit
**Objectif :** parité sur les intégrations et la traçabilité.
- [ ] UI de gestion des webhooks par carte (création, test, suppression)
- [ ] Notifications Discord (bot) pour les événements de carte
- [ ] Feed d'activité / audit (qui a fait quoi, quand) + détection d'intrusion
- [ ] **Critère de fin :** un webhook configuré reçoit un événement de test ; l'audit liste les actions récentes

## Phase 12 — CRUD cartes, Import/Export & balayage de parité
**Objectif :** cycle de vie complet des cartes + parité finale avec Wanderer.
- [ ] Créer / dupliquer / supprimer / renommer une carte
- [ ] Import / export de carte (formats wanderer)
- [ ] Balayage de parité : parcourir chaque ligne du tableau « Feature parity » du README et la valider
- [ ] **Critère de fin :** toutes les lignes « ✅ done » du README sont validées en conditions réelles

---

## Hors périmètre V1 (plus tard)
- Kill feed / killboard (`wanderer-kills` — service séparé, hors repo principal)
- Mobile app

## Notes
- `wanderer-conf.env` (secret EVE réel) = gitignoré, jamais commité.
- Remote `upstream` conservé pour récupérer les correctifs backend au futur.
- Le backend Elixir reste inchangé hors : pipeline `:spa_session`, nouveaux contrôleurs, rebrand surface.