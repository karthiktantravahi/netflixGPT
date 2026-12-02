# NetflixGPT — Phase 4: Personalized User Experience & Product Intelligence Report

**Branch:** `feature/phase-4-personalization`  
**Base Commit:** `73da876` (`feature/foundation-modernization`)  
**ESLint:** 0 errors, 0 warnings (`npm run lint`)  
**Vitest Suite:** 63 passed across 15 test files (`npm run test`)  
**Production Build:** Verified via Vite 8.3.6 in 3.00s (`npm run build`)  

---

## 1. Features Implemented

### 1.1 Personalized Movie Discovery & Refinement
- **Taste Personalization Context (`src/hooks/useAiDiscovery.js`, `server/routes/ai.js`)**:
  - Added `buildUserContext` and `buildDiscoveryPrompt` to incorporate user-saved `favoriteGenres`, `preferredMoods`, `excludeGenres`, `preferredDecade`, `preferredRuntime`, and `likedTitles` (derived from Favorites and recent Watch History) into Gemini AI requests.
  - Added a **Taste Personalization: ON/OFF** toggle and **"Curate For My Taste"** one-click action in `src/components/GptSearchBar.jsx`, allowing personalized recommendations even without typing a manual query.
  - Added **"Clear Results"** action wired to `clearAiSearch`, plus an inline **Retry** action on AI error banners.
- **Recommendation Refinement Controls (`src/components/GptMovieSuggestions.jsx`)**:
  - Added refinement pills after results load: *More Plot Twists*, *Darker Tone*, *Lighter & Uplifting*, *Hidden Indie Gems*, and *Under 100 Mins*.
  - Clicking a refinement passes a `refinement` directive back through `useAiDiscovery` while preserving the active query, moods, and user taste context.
- **Richer Match Explanations (`src/components/AiRecommendationCard.jsx`)**:
  - Displays both the editorial `aiReason` and the personalized `matchExplanation` insight banner when distinct, plus unverified TMDB fallback feedback.

### 1.2 My List / Watchlist Enhancements (`src/components/MyList.jsx`)
- **Genre & Title Filtering + Extended Sorting**:
  - Added dynamic genre filtering built from `TMDB_GENRES` (`src/utils/constants.js`) over saved `genre_ids`.
  - Updated `sanitizeMovieData` in `src/services/firestoreService.js` to extract `genre_ids` from TMDB movie detail `genres` objects so movies saved from `MovieDetailsModal` filter accurately by genre.
  - Added `Newest Release` (`year`) sorting alongside `Recently Added`, `Highest Rating`, and `Title (A-Z)`.
- **Duplicate Prevention & State Resilience**:
  - Normalized ID deduplication (`String(id)`) in both `firestoreService.js` and `userDataSlice.js`.
  - Distinguished between the true empty state (*Your List is Empty*) and a filtered empty state (*No Matching Movies* with a **Reset Filters** button).
  - Improved mobile/touch usability by keeping the quick-remove button accessible on touch devices and keyboard focus.

### 1.3 User Profile & Discovery Preferences (`src/components/Profile.jsx`)
- **Discovery Preferences Manager**:
  - Added interactive controls for **Favorite Genres** (12 genre options), **Preferred Moods** (10 mood pills), **Preferred Era**, **Preferred Runtime**, **AI Language**, and **Personalize AI Search** toggle.
  - Persists preferences to Firestore (`users/{uid}.preferences`) via `updateUserPreferences` and synchronizes with Redux (`userDataSlice` and `configslice`) with toast notifications.
- **Real Membership Metadata & Loading Skeletons**:
  - Displays actual account creation year from Firestore `createdAt` or Firebase Auth metadata, plus skeleton loaders while preferences/history are loading.
- **Search History Re-run**:
  - Users can click **Re-run** on any past AI discovery query to jump back into AI Search and execute that prompt automatically.

### 1.4 Viewing History Management (`src/services/firestoreService.js`, `src/components/Profile.jsx`, `src/components/MovieDetailsModal.jsx`)
- **Real-Time & Deduplicated Tracking**:
  - Opening movie details records the view in `users/{uid}/watchHistory/{movieId}` (keyed by movie ID to avoid Firestore duplicates) and immediately moves the title to the top of `userData.watchHistory` without duplicates via `addToWatchHistoryState`.
- **History Controls**:
  - Added `removeFromWatchHistory` (single item removal) and `clearWatchHistory` (clear all viewing history) in `firestoreService.js`, wired to controls on the Profile page.

### 1.5 User Experience, Accessibility & Code Quality
- **Global Protected-Session Synchronization**:
  - Moved `useSyncUserData()` from `Browse.jsx` into `AuthProvider` (`src/context/AuthContext.jsx`) so direct navigation or refreshes on `/my-list` and `/profile` immediately synchronize Firestore data instead of stalling on skeletons.
- **Modal Error Recovery & Accessibility (`src/components/MovieDetailsModal.jsx`)**:
  - Added TMDB fetch error state with an inline **Retry** button.
  - Added focus management on modal open (`closeButtonRef`), `aria-labelledby`, and fixed synchronous `setState` inside `useEffect`.
- **Keyboard Navigation & Mobile Header (`src/components/MovieCard.jsx`, `src/components/Header.jsx`)**:
  - Added `role="button"`, `tabIndex={0}`, `Enter`/`Space` key handlers, and visible focus rings on movie cards and recommendation cards.
  - Improved responsive navigation spacing and active route indicators in `Header.jsx`.
- **ESLint Integration (`eslint.config.js`)**:
  - Configured ESLint 9 with React and React Hooks rules and resolved all lint errors and warnings across server, client, and test files.

---

## 2. Files Created and Modified

### Created Files
- `eslint.config.js` — Flat ESLint configuration for React 19, Hooks, browser, and Node globals.
- `src/hooks/useAiDiscovery.js` — Shared personalized AI discovery execution hook and `buildUserContext` helper.
- `src/__tests__/myList.test.jsx` — Unit/integration tests for `MyList` loading, empty, genre/text filtering, reset, and removal.
- `src/__tests__/profile.test.jsx` — Unit/integration tests for `Profile` metadata, preference saving, and clearing watch/search history.
- `src/__tests__/aiPersonalizationFlow.test.jsx` — Integration tests for personalized AI discovery, refinement controls, and keyboard accessibility.
- `phase4_architecture_report.md` — Phase 4 technical architecture and verification report.

### Modified Files
- `package.json`, `package-lock.json` — Added ESLint devDependencies and `"lint": "eslint ."` script.
- `server/routes/ai.js` — Extracted `buildDiscoveryPrompt`, added `userContext` and `refinement` support, fixed regex escape lint error.
- `server/index.js`, `server/middleware/auth.js`, `server/utils/env.js` — Resolved unused variable warnings.
- `src/services/aiService.js` — Added `userContext` and `refinement` parameters to `getAiMovieRecommendations`.
- `src/services/firestoreService.js` — Added `normalizePreferences`, `subscribeToUserProfile`, `updateUserPreferences`, `subscribeToWatchHistory`, `subscribeToSearchHistory`, `removeFromWatchHistory`, `clearWatchHistory`, `deduplicateMovies`, and genre extraction from `movie.genres`.
- `src/utils/constants.js` — Added `TMDB_GENRES`, `DISCOVERY_GENRE_OPTIONS`, and `DEFAULT_USER_PREFERENCES`.
- `src/utils/gptSlice.js` — Added `setGptSearchView`, `setMoods`, `togglePersonalization`, `setPendingPrompt`, `clearPendingPrompt`, `activeRefinement`, and `isPersonalizedResult`.
- `src/utils/userDataSlice.js` — Added preferences, profile metadata, watch history deduplication/removal/clearing, and normalized ID checks.
- `src/utils/userSlice.js` — Cleaned unused reducer params.
- `src/context/AuthContext.jsx` — Mounted `useSyncUserData()` once per authenticated session and exposed `createdAt`.
- `src/hooks/useSyncUserData.js` — Subscribed to user profile/preferences, watch history, and search history alongside watchlist and favorites.
- `src/components/Browse.jsx` — Removed duplicate `useSyncUserData()` call.
- `src/components/Header.jsx` — Improved mobile nav alignment, active route underline, and explicit `setGptSearchView` routing.
- `src/components/GptSearchBar.jsx` — Added Taste Personalization toggle, *Curate For My Taste* CTA, *Clear Results*, pending prompt execution, and retryable error banner.
- `src/components/GptMovieSuggestions.jsx` — Added refinement controls bar and personalized badge.
- `src/components/AiRecommendationCard.jsx` — Rendered `matchExplanation` insight and added keyboard accessibility.
- `src/components/MyList.jsx` — Added genre filter, release-year sort, filtered empty state, mobile-visible remove button, and keyboard navigation.
- `src/components/Profile.jsx` — Added Discovery Preferences Manager, loading skeletons, single/all viewing history clearing, and AI query re-run action.
- `src/components/MovieDetailsModal.jsx` — Added TMDB fetch error + Retry state, focus management, immediate Redux watch history update, and fixed `react-hooks/set-state-in-effect`.
- `src/components/MovieCard.jsx` — Added keyboard accessibility (`role="button"`, `tabIndex`, `Enter`/`Space`) and focus styles.
- `src/components/VideoBackground.jsx` — Removed unused `videoLoaded` state.
- `src/__tests__/userDataSlice.test.js`, `src/__tests__/firestoreService.test.js`, `src/__tests__/aiParserAndValidation.test.js`, `src/__tests__/movieDetailsModal.test.jsx`, `src/__tests__/aiRecommendationRendering.test.jsx`, `src/__tests__/reduxSlices.test.js`, `src/__tests__/tmdbPagination.test.js` — Updated and expanded test coverage; removed unused imports.

---

## 3. Architecture Decisions

1. **Session-Level Firestore Synchronization in `AuthProvider`**:
   - Previously, `useSyncUserData()` was only mounted inside `Browse.jsx`. Direct navigation to `/my-list` or `/profile` prevented Firestore subscriptions from running. Moving `useSyncUserData()` to `AuthProvider` ensures all protected routes share one lifecycle-managed subscription set without duplicate listeners.
2. **Derived Draft State for Preferences (`Profile.jsx`)**:
   - Instead of synchronizing Redux `preferences` into local `useState` via `useEffect`, `Profile.jsx` overlays `localPrefEdits` onto `preferences`, keeping UI state responsive without cascading effect renders.
3. **Shared `useAiDiscovery` Hook**:
   - Centralizing query building, taste context injection, effective filter merging, Firestore history logging, and error handling inside `useAiDiscovery` prevents duplication between `GptSearchBar` and `GptMovieSuggestions` refinement controls.

---

## 4. API & Redux Changes

- **`POST /api/ai/search`**:
  - Accepts optional `userContext` (`{ favoriteGenres, preferredMoods, excludeGenres, likedTitles }`) and `refinement` string.
  - Validation accepts requests with a query, moods, OR non-empty `userContext`.
  - Response now includes `refinement` and `personalized: boolean`.
- **`gptSlice`**:
  - Added `activeRefinement`, `pendingPrompt`, `personalizationEnabled`, `isPersonalizedResult`, plus `setGptSearchView`, `setMoods`, `togglePersonalization`, `setPendingPrompt`, and `clearPendingPrompt`.
- **`userDataSlice`**:
  - Added `preferences`, `profileCreatedAt`, `isHistoryLoaded`, `isPreferencesLoaded`, plus `setPreferences`, `updatePreferencesState`, `setProfileMeta`, `addToWatchHistoryState`, `removeFromWatchHistoryState`, `clearWatchHistoryState`, and `clearSearchHistoryState`.

---

## 5. Security Considerations

- All AI calls remain routed through the backend `/api/ai/search` endpoint protected by `verifyFirebaseToken`.
- Client-side `userContext` passed to Gemini is strictly non-sensitive taste metadata (genre labels, mood names, and liked movie titles) — never API secrets or raw user credentials.
- Firestore operations remain scoped under `users/{uid}/...` with `firestore.rules` enforcing `request.auth.uid == userId`; production Firebase credentials were not modified or committed.
- No mock or fabricated API responses are used in production paths; unverified AI titles remain clearly flagged (`isVerified: false`).

---

## 6. Test Results

### ESLint (`npm run lint`)
- **Result:** Passed with **0 errors, 0 warnings**.

### Vitest (`npm run test`)
- **Result:** **15 test files passed, 63 tests passed** in `10.03s`:
  - `src/__tests__/validate.test.js` (4 tests)
  - `src/__tests__/userDataSlice.test.js` (8 tests)
  - `src/__tests__/tmdbPagination.test.js` (4 tests)
  - `src/__tests__/reduxSlices.test.js` (7 tests)
  - `src/__tests__/firestoreService.test.js` (10 tests)
  - `src/__tests__/aiParserAndValidation.test.js` (5 tests)
  - `src/__tests__/server.test.js` (1 test)
  - `src/__tests__/heroVideoControls.test.jsx` (3 tests)
  - `src/__tests__/routeGuards.test.jsx` (4 tests)
  - `src/__tests__/aiRecommendationRendering.test.jsx` (4 tests)
  - `src/__tests__/movieDetailsModal.test.jsx` (3 tests)
  - `src/__tests__/myList.test.jsx` (4 tests)
  - `src/__tests__/aiPersonalizationFlow.test.jsx` (2 tests)
  - `src/__tests__/app.test.jsx` (1 test)
  - `src/__tests__/profile.test.jsx` (3 tests)

---

## 7. Production Build Results

Executed `npm run build` (`vite build`, Vite v8.3.6):
- **Result:** Succeeded cleanly in **3.00s** (`2139 modules transformed`).
- Generated code-split chunks in `dist/`:
  - `dist/index.html` (0.76 kB)
  - `dist/assets/index-CFOj0NP2.css` (38.81 kB)
  - `dist/assets/Login-CtWZLLm-.js` (3.48 kB)
  - `dist/assets/MyList-TDRWB3bF.js` (8.34 kB)
  - `dist/assets/MovieDetailsModal-LIWy5QEk.js` (12.32 kB)
  - `dist/assets/GptSearchBar-BabkuJxG.js` (16.11 kB)
  - `dist/assets/Profile-BEdYN02x.js` (17.34 kB)
  - `dist/assets/Browse-Bo44qWtP.js` (26.01 kB)
  - `dist/assets/index-BFSik4EJ.js` (678.64 kB)

---

## 8. Known Limitations

1. **Bundle Chunk Size Warning**: The shared vendor chunk (`index-*.js`, 678.64 kB minified / 213.33 kB gzip) exceeds Vite's default 500 kB warning threshold because Firebase SDK and Redux/Router are bundled together. Manual chunk splitting (`manualChunks` for `firebase` and `react-vendor`) can be added in Phase 5.
2. **Live Firestore / Gemini Verification**: Live end-to-end persistence and Gemini calls require configuring `.env` (`GEMINI_API_KEY`, `TMDB_API_KEY`, `VITE_TMDB_KEY`, and enabling Firestore in the target Firebase project). Unit/integration tests verify logic via mocked Firebase/fetch boundaries.
3. **ESLint v9 Support Notice**: `eslint@^9.22.0` (`9.39.5`) was installed because `eslint-plugin-react@7.37.5` currently restricts its peer dependency to `eslint <= 9`.

---

## 9. Recommended Next Steps for Phase 5

1. **Production Deployment & Cloud Hosting**:
   - Configure production Firebase environment variables, deploy `firestore.rules`, host the Vite `dist/` bundle on Firebase Hosting, and deploy the Express backend to Cloud Run / Render / Railway with `FIREBASE_SERVICE_ACCOUNT_KEY`.
2. **Bundle & Performance Optimization**:
   - Add Vite `manualChunks` configuration to split `firebase`, `react-router`, and `lucide-react` into cacheable vendor chunks, and add progressive image placeholders.
3. **End-to-End Browser QA**:
   - Add Playwright E2E tests against Firebase Emulators (`auth` + `firestore`) covering login, watchlist sync, profile preferences, and AI refinement flows.
