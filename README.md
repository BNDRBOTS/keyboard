# RETROTERM // KEYS-9000

A 3D keyboard built with **React Three Fiber** and **Next.js**, with a retro CRT terminal overlay. Type on your physical keyboard, click the 3D keys, and chat with an AI assistant streamed through **OpenRouter** (or the built-in offline KEYS-9000 persona when no key is configured).

**There is no database and no server-side memory.** The Settings modal lets each visitor choose device storage (`localStorage`), tab-only storage (`sessionStorage`), or no saved chat. The server is stateless: each request contains the message plus an optional short context window supplied by the browser. English, Spanish, and French are built in.

---

## What is in the box

| Area | Implementation |
|---|---|
| 3D keyboard | `src/components/KeyboardScene.tsx`, `src/lib/keyboardLayout.ts` — 58 individually modelled keys, lighting, shadows, press animation, caps LED |
| Terminal overlay | `src/components/Terminal.tsx`, `src/components/KeyboardTerminal.tsx` — responsive CRT styling, streaming output, safe inline citations, `/help`, `/clear` |
| Settings | `src/components/SettingsModal.tsx`, `src/lib/settings.ts` — language, device/tab/off memory, conversation context, live web, clear and tour controls |
| Quick tour | `src/components/QuickTour.tsx` — first-run, three-step, plain-language tour; replayable from Settings |
| AI route | `src/app/api/chat/route.ts` — stateless server-only OpenRouter streaming, local fallback, validation, rate limiting |
| OpenRouter client | `src/lib/openrouter.ts` — documented `/api/v1/chat/completions` request, SSE parser, optional app-attribution headers |
| Offline persona | `src/lib/localAi.ts` — deterministic KEYS-9000 replies when cloud is unavailable |
| Browser history | `src/lib/chatHistory.ts` — validated device/tab/off storage, cross-tab sync, 100-line cap; no server persistence |
| Live grounding | `src/lib/prompts.ts`, `src/lib/openrouter.ts` — current-information answers through OpenRouter web search with real inline citations |
| PWA | `src/app/manifest.ts`, `public/sw.js` — installable phone/desktop shell with offline fallback |
| Health | `src/app/api/health/route.ts` — liveness plus current AI mode; no database required |
| Deploy | `railway.json`, `.nvmrc` — plain `next start`, healthchecked at `/api/health` |
| Tests | `tests/unit`, `tests/e2e` — real Next.js server and real headless Chromium with WebGL |

No API keys or environment-specific URLs are hard-coded. Every secret/connection value comes from environment variables (see `.env.example`). `openrouter/free` is only the fallback model: a Railway `OPENROUTER_MODEL` variable always takes precedence. The browser can turn live web search off per request; when enabled, OpenRouter retrieves current public pages and the model is instructed to cite real URLs inline.

---

## Environment variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `OPENROUTER_API_KEY` | For cloud AI | — | OpenRouter key (`sk-or-...`). If unset, the app runs in local KEYS-9000 mode. |
| `OPENROUTER_MODEL` | No | `openrouter/free` | Any `author/model` slug from [openrouter.ai/models](https://openrouter.ai/models). Use `openrouter/free` or a `:free` model for zero-cost usage. |
| `OPENROUTER_BASE_URL` | No | `https://openrouter.ai/api/v1` | Override only for a proxy/compatible endpoint. |
| `OPENROUTER_SITE_URL` | No | — | Sent as `HTTP-Referer` for OpenRouter app attribution. |
| `OPENROUTER_APP_NAME` | No | — | Sent as `X-OpenRouter-Title` for OpenRouter app attribution. |
| `RATE_LIMIT_MAX` | No | `30` | Chat requests per minute per client IP. Set `20` to match OpenRouter's free-model ceiling. |

`.env` is git-ignored. Use `.env.example` as the template.

---

## Local development

```bash
cp .env.example .env          # optional: add OPENROUTER_API_KEY
npm install
npm run dev                   # http://localhost:3000
```

No database, migration, or Docker setup is needed.

Useful commands:

```bash
npm run lint                  # ESLint (Next.js core-web-vitals)
npm run typecheck             # tsc --noEmit
npm run build                 # production build
npm run test:unit             # unit/mechanism tests
npm run test:e2e              # build + full end-to-end suite
```

---

## Deploy on Railway

### 1. Create the service

1. Push this repository to GitHub.
2. In Railway: **New Project → Deploy from GitHub Repo** and select this repo.
3. No database plugin is needed.

### 2. Add the OpenRouter API key (the exact place)

1. Open the **application service**.
2. Click the **Variables** tab.
3. Click **New Variable** (or **Raw Editor** if you prefer pasting).
4. Enter:
   - **Name:** `OPENROUTER_API_KEY`
   - **Value:** your key from **https://openrouter.ai/settings/keys** (it starts with `sk-or-`).
5. Save. Railway will redeploy the service with the new variable.

The key is read only in `src/lib/openrouter.ts` on the server. It is never exposed to the browser. If you skip this variable, the app still works in local KEYS-9000 mode.

### 3. Optional variables

Add these in the same **Variables** tab if desired:

| Name | Example value |
|---|---|
| `OPENROUTER_MODEL` | `openrouter/free` or `google/gemma-4-26b-a4b-it:free` |
| `OPENROUTER_SITE_URL` | `https://your-app.up.railway.app` |
| `OPENROUTER_APP_NAME` | `RETROTERM` |
| `RATE_LIMIT_MAX` | `20` |

Free model options: **https://openrouter.ai/models?pricing=free**

### 4. What Railway runs

`railway.json` configures:

- **Start command:** `npm run start`
- **Healthcheck:** `GET /api/health` returns `{"ok":true,"mode":"cloud","keyPresent":true,"model":"..."}`; when no key is visible it returns `"mode":"local"` and `"keyPresent":false`.
- **Restart policy:** on failure, up to 10 retries.

### 5. Verify the deploy

```bash
curl https://<your-service>.up.railway.app/api/health
# {"ok":true,"mode":"cloud","keyPresent":true,"model":"openrouter/free"}
```

Open the app URL. The terminal header should show **ONLINE** when `OPENROUTER_API_KEY` is set, or **LOCAL** when it is not. Send a message, reload the page, and confirm the conversation is restored from browser `localStorage`.

> If the UI shows `LOCAL` after adding the key, confirm the variable was added to the **application service** and trigger a redeploy.

---

## Privacy, security and performance

- **No server memory:** the API never writes conversations to disk or a database. The browser sends only the last 16 messages as context, and the server validates that payload.
- **User-controlled memory:** device history uses `localStorage`; tab history uses `sessionStorage`; “Do not save” writes neither. History is capped at 100 lines, sanitized, cleared with `/clear`, and only used as context when “Remember the conversation” is on.
- **Secrets stay server-side:** `OPENROUTER_API_KEY` is never imported by client components.
- **Input validation:** messages are 1–2000 chars; oversized bodies get `413`; malformed JSON gets `400`; history entries are role-checked and length-capped.
- **Rate limiting:** fixed-window per-IP limiter on chat (`429` + `Retry-After`). For multi-instance deployments, replace the in-memory store with Redis.
- **Security headers:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and HSTS; `X-Powered-By` is disabled.
- **Resilient AI:** cloud failures and empty streams always produce a real local answer; partial streams are never duplicated or replaced by a blank/“no response” line.
- **Efficient streaming:** SSE is parsed incrementally, history is bounded (16 context rows / 100 stored rows), and responses use `X-Accel-Buffering: no`.

---

## Tests and receipts

The suite tests the real mechanisms, not mocks of them:

- **Unit tests** (`tests/unit`): OpenRouter config/header construction, SSE chunk-boundary parsing, rate-limit windows, keyboard geometry/mappings, local persona, and server-rendered terminal markup.
- **E2E tests** (`tests/e2e`):
  - starts the actual production Next.js server with no database;
  - verifies health, security headers, SSR, statelessness, validation (`400`/`413`), streaming, OpenRouter URL/headers/body, client-supplied history context, cloud-failure fallback, local-only mode, and `429` rate limiting;
  - verifies PWA manifest/icons/service worker, language and live-web routing, empty-stream fallback, and API validation;
  - launches real headless Chromium (with WebGL), loads the page, checks the live WebGL context, sends a chat through the UI, reloads to prove `localStorage` persistence, reloads offline through the installed app shell, runs `/clear`, exercises the physical-keyboard path, and clicks the 3D keys until a modelled key types into the terminal;
  - exercises a 390px mobile viewport: dialog bounds, horizontal overflow, language, memory, context, live-web toggles, clear/tour controls, and actual request/storage effects.

Run everything:

```bash
npm test
```

Artifacts (including `test-results/home.png` and any configured reporters) are written under `test-results/` and are git-ignored.