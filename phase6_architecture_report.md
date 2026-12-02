# NetflixGPT — Phase 6: Production Readiness & Deployment Report

**Branch:** `feature/phase-6-production-readiness`  
**Base Commit:** `c8cac1d` (`feature/phase-5-firebase-persistence`)  
**ESLint (`npm run lint`):** 0 errors, 0 warnings  
**Vitest Unit/Integration (`npm run test`):** 20 test files passed, **88 tests passed**  
**Playwright Browser E2E (`npm run test:e2e`):** **2 passed** (9.7s, Chrome)  
**Firestore Emulator Rules (`npm run test:rules`):** **4 skipped** (Emulator not running locally; requires Firebase CLI + Java 11+)  
**Production Build (`npm run build`):** Built cleanly in **2.03s** with **0 chunk-size warnings**  

---

## 1. Production Audit & Resolved Bottlenecks

Before Phase 6 changes, inspecting the Phase 5 build (`dist/assets/`) and codebase revealed:
1. **765.44 kB Monolithic Entry Bundle**: `AuthContext.jsx` statically imported `useSyncUserData` and `firestoreService.js`, pulling the entire Cloud Firestore SDK into the initial entry preload on `/` even for unauthenticated users.
2. **Eagerly Loaded Heavy Components**: `GptSearch` and `MovieDetailsModal` were bundled eagerly inside `Browse.jsx`, `MyList.jsx`, and `Profile.jsx`. `Profile.jsx` also imported `MOOD_PILLS` from `GptSearchBar.jsx`, creating cross-chunk coupling.
3. **Coarse Redux Selectors**: `SecondaryContainer.jsx` subscribed to `store.movies` as a whole, re-rendering all four `MovieList` rows whenever `selectedMovieId`, `trailerVideo`, or pagination flags changed.
4. **Oversized Card Posters & Missing Assets**: Card thumbnails loaded `w780` TMDB posters instead of `w342`, `public/index.html` was leftover from CRA, `public/manifest.json` referenced missing `logo192.png`/`logo512.png`, and `favicon.ico` was missing.
5. **Unbounded Backend Inputs & Missing Rate Limiting**: `server/routes/ai.js` lacked rate limiting, query/refinement max-length bounds, and TMDB request timeouts; `server/index.js` lacked multi-origin CORS, security headers, `/api/ready`, graceful `SIGTERM` shutdown, and `Dockerfile`.

---

## 2. Performance Changes & Before/After Bundle Comparison

### Key Optimizations Implemented
- **Deferred Firestore Loading ([`src/utils/firestoreDb.js`](file:///C:/Users/karth/Downloads/netflixGPT/src/utils/firestoreDb.js), [`src/components/UserDataSynchronizer.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/UserDataSynchronizer.jsx), [`src/components/ProtectedRoute.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/ProtectedRoute.jsx), [`src/context/AuthContext.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/context/AuthContext.jsx))**:
  - Separated Firestore initialization into `firestoreDb.js`, removed static `firestoreService`/`useSyncUserData` imports from `AuthContext.jsx`, and lazy-loaded `UserDataSynchronizer` inside `ProtectedRoute.jsx`.
  - Result verified in `dist/index.html`: `firebase-firestore` (`260.48 kB` / `76.27 kB` gzip) is **no longer preloaded** on the unauthenticated entry page and downloads only after authentication.
- **Non-Circular Vendor Chunking ([`vite.config.js`](file:///C:/Users/karth/Downloads/netflixGPT/vite.config.js))**:
  - Split `framework` (React, ReactDOM, Router, Redux), `firebase-core` (App/Auth/Analytics), and `firebase-firestore` without circular warnings or excessive tiny chunks.
- **Component-Level Lazy Loading & Memoization**:
  - Lazy-loaded `GptSearch` in `Browse.jsx` and `MovieDetailsModal` in `Browse.jsx`, `MyList.jsx`, and `Profile.jsx` (mounted only when `selectedMovieId` is set).
  - Moved `MOOD_PILLS` and `PROMPT_PRESETS` to `src/utils/constants.js` to decouple `Profile.jsx` from `GptSearchBar.jsx`.
  - Replaced whole-slice `store.movies` subscription in `SecondaryContainer.jsx` with granular selectors and wrapped `MovieCard.jsx` and `MovieList.jsx` in `React.memo`.
- **Image & Head Hints**:
  - Added `IMG_CARD_CDN` (`w342`) for poster thumbnails in `MovieCard.jsx`, `MyList.jsx`, `Profile.jsx`, and `MovieDetailsModal.jsx` ("More Like This").
  - Added `preconnect` (`https://image.tmdb.org`), `dns-prefetch` (`https://api.themoviedb.org`), `public/favicon.svg`, and updated `public/manifest.json`; removed stale `public/index.html`.

### Before vs. After Production Build (`vite build`)

| Metric / Chunk | Phase 5 Baseline | Phase 6 Optimized | Improvement |
| :--- | :--- | :--- | :--- |
| **Build Time** | `3.79s` | `2.03s` | **-46.4%** |
| **Vite Chunk Size Warnings** | 1 warning (`> 500 kB`) | **0 warnings** | Resolved |
| **Largest JS Chunk** | `765.44 kB` (`238.59 kB` gzip) | `291.90 kB` (`93.56 kB` gzip) | **-61.9%** |
| **Initial Entry Preloaded JS (on `/`)** | `765.44 kB` (`238.59 kB` gzip) | `498.57 kB` (`162.25 kB` gzip)* | **-34.9% raw / -32.0% gzip** |
| **Firestore SDK on `/` Preload** | Loaded upfront | **Deferred (`0 kB` until auth)** | **-260.48 kB** deferred |
| **`Browse` Route Chunk** | `26.12 kB` (`7.69 kB` gzip) | `15.87 kB` (`5.26 kB` gzip) | **-39.2%** |

*\*Phase 6 initial preloaded JS on `/` consists of `index` (`27.67 kB`) + `rolldown-runtime` (`0.72 kB`) + `framework` (`291.90 kB`) + `firebase-core` (`175.47 kB`) + `firebase` (`2.81 kB`).*

---

## 3. Backend Security & Rate Limiting ([`server/`](file:///C:/Users/karth/Downloads/netflixGPT/server))

1. **Configurable Instance-Local Rate Limiter ([`server/middleware/security.js`](file:///C:/Users/karth/Downloads/netflixGPT/server/middleware/security.js))**:
   - `aiRateLimiter` (`AI_RATE_LIMIT_MAX=20` / `AI_RATE_LIMIT_WINDOW_MS=60000`) runs *after* `verifyFirebaseToken`, keying by authenticated `uid:<uid>` (falling back to `ip:<ip>`).
   - `globalApiLimiter` (`API_RATE_LIMIT_MAX=120` / `API_RATE_LIMIT_WINDOW_MS=60000`) guards `/api/*` while explicitly skipping `/api/health` and `/api/ready` probes.
   - Emits `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After`, and `429 RateLimitExceeded` JSON responses.
   - **Important Architectural Caveat**: This in-memory rate limiter is **instance-local** per Cloud Run container and does **not** coordinate limits across multiple horizontally scaled instances. For globally coordinated rate limiting at scale, place Google Cloud Armor in front of Cloud Run or back the limiter with Cloud Memorystore (Redis).
2. **Input Bounds & External Timeouts ([`server/routes/ai.js`](file:///C:/Users/karth/Downloads/netflixGPT/server/routes/ai.js))**:
   - Added `validateSearchRequestBody`: rejects `query > 400` chars, `refinement > 200` chars, `moods > 10`, `excludeGenres > 15`, and invalid `language` values with `400 Validation Error`.
   - Added `AbortSignal.timeout(TMDB_TIMEOUT_MS)` (default `8000ms`) on all external TMDB `fetch` calls.
3. **CORS, Security Headers & Probes ([`server/index.js`](file:///C:/Users/karth/Downloads/netflixGPT/server/index.js), [`server/utils/env.js`](file:///C:/Users/karth/Downloads/netflixGPT/server/utils/env.js))**:
   - Configured `app.set("trust proxy", 1)`, `app.disable("x-powered-by")`, tight `64kb` JSON limit, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and production `Strict-Transport-Security`.
   - Multi-origin CORS via comma-separated `CORS_ORIGINS` / `CLIENT_URL`, rejecting disallowed browser origins with `403`.
   - `/api/health`: lightweight liveness probe returning `200 { status: "ok", uptimeSeconds, timestamp }`.
   - `/api/ready`: validates required config flags (`geminiConfigured`, `tmdbConfigured`, `firebaseAdminConfigured`, `firebaseProjectConfigured`) without exposing secret values or probing external APIs (`200` when ready, `503` when `GEMINI_API_KEY` is missing).
   - Sanitized production `500` responses, structured JSON request logs (`requestId`, `method`, `path`, `status`, `durationMs`), and graceful `SIGTERM`/`SIGINT` shutdown.

---

## 4. Production Deployment Architecture & Infrastructure

```mermaid
flowchart LR
    User["User Browser"] -->|"HTTPS / Static + Assets"| Hosting["Firebase Hosting (dist/)"]
    Hosting -->|"/api/** Rewrite"| CloudRun["Google Cloud Run (Express API Container)"]
    Hosting -->|"SPA Fallback /index.html"| User
    User -->|"Client Auth & Offline Cache"| Firebase["Firebase Auth & Cloud Firestore (firestore.rules)"]
    CloudRun -->|"Runtime Secrets"| SecretMgr["Google Cloud Secret Manager"]
    CloudRun -->|"Verify ID Token"| FirebaseAdmin["Firebase Admin SDK"]
    CloudRun -->|"AI Discovery (8s TMDB Timeout)"| External["Gemini 2.0 Flash + TMDB API"]
```

- **Frontend (Firebase Hosting — [`firebase.json`](file:///C:/Users/karth/Downloads/netflixGPT/firebase.json))**:
  - Serves `dist/` with `Cache-Control: public, max-age=31536000, immutable` on `/assets/**`, `no-cache, no-store, must-revalidate` on `/index.html`, security headers, `/api/**` Cloud Run rewrite (`serviceId: "netflix-gpt-api"`, `region: "us-central1"`), and SPA fallback rewrite.
- **Backend (Google Cloud Run — [`Dockerfile`](file:///C:/Users/karth/Downloads/netflixGPT/Dockerfile), [`.dockerignore`](file:///C:/Users/karth/Downloads/netflixGPT/.dockerignore))**:
  - Multi-stage `node:22-alpine` image installing production dependencies (`npm ci --omit=dev`), running as non-root `appuser` on `PORT=8080`, with `/api/health` container healthcheck.
  - **Zero baked-in secrets**: All sensitive keys (`GEMINI_API_KEY`, `TMDB_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`) must be injected at deploy/runtime via **Google Cloud Secret Manager** (`--set-secrets`).
- **Rollback Strategy**:
  - **Frontend**: `firebase hosting:rollback` (instant atomic rollback to previous Hosting release).
  - **Backend**: `gcloud run services update-traffic netflix-gpt-api --to-revisions=<PREVIOUS_REVISION>=100` (zero-downtime instant traffic shift).
  - **Rules**: Keep previous `firestore.rules` tagged in Git; revert and re-deploy via `firebase deploy --only firestore:rules` if needed.

---

## 5. Distinct Testing Results (No Faked Passing Assertions)

### Category 1 — Vitest Unit & Integration Tests (`npm run test`)
- **Result:** **20 test files passed, 88 tests passed, 0 failed, 0 skipped** (`10.42s`).
- Covers auth validation, Redux slices, `userDataSlice` stale-snapshot guards, `firestoreService` retry/batch logic, `AuthContext` isolation, `aiService` 401 token refresh, `useSyncUserData` offline/error handling, `MyList`, `Profile`, `MovieDetailsModal`, `Hero` controls, `serverSecurity` (health, ready, rate limiter, CORS, input bounds), and static `firestore.rules` assertions.

### Category 2 — Playwright Browser E2E Tests (`npm run test:e2e`)
- **Result:** **2 passed, 0 failed, 0 skipped** (`9.7s` in headless Chrome against `vite preview` production bundle).
- File: [`e2e/netflixgpt.spec.js`](file:///C:/Users/karth/Downloads/netflixGPT/e2e/netflixgpt.spec.js), Config: [`playwright.config.js`](file:///C:/Users/karth/Downloads/netflixGPT/playwright.config.js).
- Flows verified:
  1. Registration form validation, Sign Up, `/browse` rail loading, `MovieDetailsModal` inspection, My List & Favorites toggles, Escape-key close, AI Search discovery + `"More Plot Twists"` refinement.
  2. Alice login -> modal viewing history & My List -> `/my-list` -> `/profile` preferences toggle -> Sign Out -> Bob login in same browser session -> verified Bob's `/my-list` is empty and `/profile` shows Bob's account with zero Alice data leakage.
- **External Service Boundary Note**: In E2E tests, Firebase Auth REST endpoints (`identitytoolkit` / `securetoken`), TMDB API/CDN, and `/api/ai/search` are deterministically intercepted via `page.route`, and `firestore.googleapis.com` is aborted so Firestore exercises local IndexedDB offline cache without touching production Firebase.

### Category 3 — Real Firestore Emulator Security Rules (`npm run test:rules`)
- **Result:** **1 test file skipped, 4 tests skipped** (`tests/rules/firestore.rules.test.js`).
- **Exact Environmental Blocker**: `firebase` CLI is not installed globally on this host and installed Java is `1.8.0_251` (`C:\Program Files\Java\jre1.8.0_251`), whereas Cloud Firestore Emulator requires Java 11+ (Java 21 recommended). As a result, live emulator enforcement was **not** executed locally; instead, [`tests/rules/firestore.rules.test.js`](file:///C:/Users/karth/Downloads/netflixGPT/tests/rules/firestore.rules.test.js) explicitly probes `127.0.0.1:8080`, skips with diagnostic output, and is wired into [`.github/workflows/ci.yml`](file:///C:/Users/karth/Downloads/netflixGPT/.github/workflows/ci.yml) (`firestore-emulator-rules` job with `java-version: "21"` + `firebase-tools`).

### Linting & Build
- **`npm run lint`:** Exited `0` (**0 errors, 0 warnings**).
- **`npm run build`:** Exited `0` (**`2.03s`**, `2140 modules transformed`, `0` chunk warnings).

---

## 6. Files Created and Modified

### Created
- [`Dockerfile`](file:///C:/Users/karth/Downloads/netflixGPT/Dockerfile), [`.dockerignore`](file:///C:/Users/karth/Downloads/netflixGPT/.dockerignore) — Cloud Run container configuration.
- [`server/middleware/security.js`](file:///C:/Users/karth/Downloads/netflixGPT/server/middleware/security.js) — Security headers, instance-local rate limiter, multi-origin CORS parser.
- [`src/utils/firestoreDb.js`](file:///C:/Users/karth/Downloads/netflixGPT/src/utils/firestoreDb.js) — Deferred Firestore initialization & persistence setup.
- [`src/components/UserDataSynchronizer.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/UserDataSynchronizer.jsx) — Lazy-loaded sync wrapper for `ProtectedRoute`.
- [`public/favicon.svg`](file:///C:/Users/karth/Downloads/netflixGPT/public/favicon.svg) — App vector favicon.
- [`src/__tests__/serverSecurity.test.js`](file:///C:/Users/karth/Downloads/netflixGPT/src/__tests__/serverSecurity.test.js) — Backend health, readiness, rate limit, CORS, and input-bound tests.
- [`vitest.rules.config.js`](file:///C:/Users/karth/Downloads/netflixGPT/vitest.rules.config.js), [`tests/rules/firestore.rules.test.js`](file:///C:/Users/karth/Downloads/netflixGPT/tests/rules/firestore.rules.test.js) — Real Firestore Emulator rules suite.
- [`playwright.config.js`](file:///C:/Users/karth/Downloads/netflixGPT/playwright.config.js), [`e2e/netflixgpt.spec.js`](file:///C:/Users/karth/Downloads/netflixGPT/e2e/netflixgpt.spec.js) — Playwright browser E2E suite.
- `phase6_architecture_report.md` — Phase 6 production-readiness report.

### Modified / Removed
- [`vite.config.js`](file:///C:/Users/karth/Downloads/netflixGPT/vite.config.js), [`index.html`](file:///C:/Users/karth/Downloads/netflixGPT/index.html), [`public/manifest.json`](file:///C:/Users/karth/Downloads/netflixGPT/public/manifest.json), removed `public/index.html`.
- [`src/utils/firebase.js`](file:///C:/Users/karth/Downloads/netflixGPT/src/utils/firebase.js), [`src/services/firestoreService.js`](file:///C:/Users/karth/Downloads/netflixGPT/src/services/firestoreService.js), [`src/context/AuthContext.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/context/AuthContext.jsx), [`src/components/ProtectedRoute.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/ProtectedRoute.jsx).
- [`src/components/Browse.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/Browse.jsx), [`src/components/SecondaryContainer.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/SecondaryContainer.jsx), [`src/components/MovieCard.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/MovieCard.jsx), [`src/components/MovieList.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/MovieList.jsx), [`src/components/MyList.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/MyList.jsx), [`src/components/Profile.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/Profile.jsx), [`src/components/MovieDetailsModal.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/MovieDetailsModal.jsx), [`src/components/GptSearchBar.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/components/GptSearchBar.jsx), [`src/utils/constants.js`](file:///C:/Users/karth/Downloads/netflixGPT/src/utils/constants.js), [`src/index.jsx`](file:///C:/Users/karth/Downloads/netflixGPT/src/index.jsx).
- [`server/index.js`](file:///C:/Users/karth/Downloads/netflixGPT/server/index.js), [`server/routes/ai.js`](file:///C:/Users/karth/Downloads/netflixGPT/server/routes/ai.js), [`server/utils/env.js`](file:///C:/Users/karth/Downloads/netflixGPT/server/utils/env.js), [`src/services/aiService.js`](file:///C:/Users/karth/Downloads/netflixGPT/src/services/aiService.js).
- [`firebase.json`](file:///C:/Users/karth/Downloads/netflixGPT/firebase.json), [`.env.example`](file:///C:/Users/karth/Downloads/netflixGPT/.env.example), [`.github/workflows/ci.yml`](file:///C:/Users/karth/Downloads/netflixGPT/.github/workflows/ci.yml), [`package.json`](file:///C:/Users/karth/Downloads/netflixGPT/package.json), [`package-lock.json`](file:///C:/Users/karth/Downloads/netflixGPT/package-lock.json), [`eslint.config.js`](file:///C:/Users/karth/Downloads/netflixGPT/eslint.config.js), [`.gitignore`](file:///C:/Users/karth/Downloads/netflixGPT/.gitignore).

---

## 7. Remaining Risks & Limitations

1. **Firestore Rules Live Execution Pending**: Must be executed in CI (`firestore-emulator-rules` job) or locally after installing Java 11+/21+ and `firebase-tools` before deploying `firestore.rules` to production.
2. **Instance-Local Rate Limiting**: Multi-instance Cloud Run scaling will multiply effective per-user rate limits by active instance count until backed by Redis/Memorystore or Cloud Armor.
3. **Client-Side `VITE_TMDB_KEY`**: TMDB read-access token remains exposed in client requests for catalog browsing (`useNowPlayingMovies`, etc.) — migrating catalog fetches behind a cached Cloud Run TMDB proxy can eliminate client-side TMDB token exposure if desired.
4. **Legacy Firebase Web API Key Rotation**: As noted in Phase 1, rotate historical Firebase/TMDB/Gemini credentials and restrict Firebase Web API key HTTP referrers in Google Cloud Console before public launch.

---

## 8. Pre-Deployment Checklist (Manual Approval Required)

- [ ] Upgrade local Java to 21 (or verify GitHub Actions `firestore-emulator-rules` job passes `npm run test:rules`).
- [ ] Store `GEMINI_API_KEY`, `TMDB_API_KEY`, and `FIREBASE_SERVICE_ACCOUNT_KEY` in **Google Cloud Secret Manager**.
- [ ] Restrict Firebase Web API key referrers in Google Cloud Console to production Hosting domains (`*.web.app`, `*.firebaseapp.com`, custom domain).
- [ ] Build & deploy Cloud Run service `netflix-gpt-api` in `us-central1` with `CORS_ORIGINS` set to Hosting URLs and secrets mounted from Secret Manager; verify `/api/health` and `/api/ready`.
- [ ] Deploy Firestore rules (`firebase deploy --only firestore:rules`) after verifying emulator rules pass.
- [ ] Build frontend with production `VITE_FIREBASE_*` env vars and deploy Firebase Hosting (`firebase deploy --only hosting`).
- [ ] Verify end-to-end production login, AI search, My List, Profile preferences, and Cloud Logging error rates.
