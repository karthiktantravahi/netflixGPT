# NetflixGPT — Phase 5: Firebase Persistence & Data Reliability Report

**Branch:** `feature/phase-5-firebase-persistence`  
**Base Commit:** `dcf1c8d` (`feature/phase-4-personalization`)  
**ESLint:** 0 errors, 0 warnings (`npm run lint`)  
**Vitest Suite:** 82 passed across 19 test files (`npm run test`)  
**Production Build:** Verified via Vite 8.3.6 in 3.79s (`npm run build`)  

---

## 1. Existing Architecture Audit (Baseline Summary)

Before implementing Phase 5, the codebase was audited across `firestoreService.js`, `userDataSlice.js`, `useSyncUserData.js`, `AuthContext.jsx`, `firebase.js`, `firestore.rules`, `aiService.js`, and `server/middleware/auth.js`:

1. **Offline Persistence & Write Queue**: `src/utils/firebase.js` previously used `getFirestore(app)` without `persistentLocalCache` / `persistentMultipleTabManager`.
2. **Listener Error Handling**: All five real-time listeners in `firestoreService.js` (`subscribeToWatchlist`, `subscribeToFavorites`, `subscribeToUserProfile`, `subscribeToWatchHistory`, `subscribeToSearchHistory`) called `callback([])` (or reset defaults) on error, wiping valid Redux state on transient failures.
3. **Timestamp Serialization**: Raw Firestore `Timestamp` values were stored in Redux arrays and `null` pending timestamps were not normalized.
4. **Redundant Writes & Reads**: `createUserDocument` executed `getDoc` + `setDoc(..., { merge: true })` on every auth callback even when profile fields had not changed; `clearWatchHistory` and `clearSearchHistory` ran individual `deleteDoc` calls instead of atomic `writeBatch` operations.
5. **Account Isolation**: `signOutUser` and account transitions did not clear `gptSlice` (`clearAiSearch`, `setGptSearchView(false)`) or `moviesSlice` (`clearSelectedMovieId`), risking cross-account UI state leakage within a single SPA session.
6. **Token Expiry & 401 Handling**: `aiService.js` did not refresh expired Firebase ID tokens on `401 Unauthorized`; `server/middleware/auth.js` bypassed `verifyIdToken` failures in non-production even when `FIREBASE_SERVICE_ACCOUNT_KEY` was configured.
7. **Security Rules**: `firestore.rules` checked `isOwner(userId)` without validating document field allowlists, types, `uid`/`createdAt` immutability, or subcollection document IDs.

---

## 2. Firestore Schema (Backward-Compatible)

```text
users/{uid}
  ├── uid: string (matches {uid})
  ├── displayName: string (<= 120 chars)
  ├── email: string (<= 254 chars)
  ├── photoURL: string (<= 1024 chars)
  ├── createdAt: timestamp (immutable once set)
  ├── updatedAt: timestamp
  └── preferences: map
        ├── lang: string (<= 20 chars)
        ├── adultContent: boolean
        ├── favoriteGenres: list (<= 20 items)
        ├── preferredMoods: list (<= 20 items)
        ├── excludeGenres: list (<= 20 items)
        ├── preferredDecade: string (<= 20 chars)
        ├── preferredRuntime: string (<= 20 chars)
        └── usePersonalization: boolean

users/{uid}/watchlist/{movieId}
users/{uid}/favorites/{movieId}
users/{uid}/watchHistory/{movieId}
  ├── id: int | string (matches {movieId})
  ├── title: string (1..300 chars)
  ├── poster_path: string (<= 500 chars)
  ├── backdrop_path: string (<= 500 chars)
  ├── vote_average: number (0..10)
  ├── release_date: string (<= 40 chars)
  ├── overview: string (<= 5000 chars)
  ├── genre_ids: list (<= 20 items)
  └── addedAt | favoritedAt | watchedAt: timestamp

users/{uid}/searchHistory/{searchId}
  ├── query: string (1..500 chars)
  ├── recommendedTitles: list (<= 20 items)
  └── searchedAt: timestamp
```

- **Backward Compatibility**: Legacy Phase 2/3 user documents that lack `updatedAt` or newer `preferences` keys remain fully readable and updatable without forced schema migrations.

---

## 3. Firestore Security Rules (`firestore.rules`)

- **Owner Isolation**: Every read, create, update, and delete on `users/{userId}` and its four subcollections requires `request.auth != null && request.auth.uid == userId`.
- **Field Allowlists & Validation**:
  - `users/{userId}` enforces `hasOnly(...)` keys, `uid == userId`, `preferences` map validation (`isValidPreferences`), and prevents modifying `uid` or `createdAt` on update (`isValidUserUpdate`).
  - `watchlist`, `favorites`, and `watchHistory` enforce `hasAll(['id', 'title', timestampField])`, `hasOnly(...)`, `id` parity with `{movieId}`, bounded string lengths, and `vote_average` between `0` and `10`.
  - `searchHistory` enforces `hasAll(['query', 'searchedAt'])`, `hasOnly(['query', 'recommendedTitles', 'searchedAt'])`, and `query` length `1..500`.
- **Default Deny**: `match /{document=**} { allow read, write: if false; }`.
- **Deployment Safety**: Security rules were **not** deployed to production (`firebase deploy` was not run).

---

## 4. Authentication & Session Security Changes

1. **Multi-Account Isolation (`src/context/AuthContext.jsx`)**:
   - Tracks `previousUidRef`. On logout (`signOutUser`) or direct User A &rarr; User B account switch without browser reload, `clearSessionState()` immediately resets `userDataSlice`, `gptSlice` (`clearAiSearch`, `setGptSearchView(false)`), and `moviesSlice` (`clearSelectedMovieId`).
   - Subscribes to `onIdTokenChanged` (with safe fallback for minimal test stubs) to detect revoked/expired tokens.
   - Surfaces `createUserDocument` failures to Redux `syncError` rather than swallowing them.
2. **Single Forced Token-Refresh Retry (`src/services/aiService.js`)**:
   - On `401 Unauthorized`, if `auth.currentUser` exists, performs **exactly one** `currentUser.getIdToken(true)` forced refresh and retries `/api/ai/search` once.
   - Non-401 errors (`400`, `403`, `500`, etc.) never trigger token refresh retries.
   - If the retry also returns `401`, dispatches `"netflixgpt:session-expired"`, prompting `AuthContext` to cleanly sign out and display `sessionError` in `Login.jsx`.
3. **Server Token Middleware (`server/middleware/auth.js`)**:
   - When `FIREBASE_SERVICE_ACCOUNT_KEY` is configured, invalid or expired tokens are always rejected with `401` even outside production.

---

## 5. Synchronization & Offline Reliability Architecture

```mermaid
flowchart TD
    Auth["AuthContext (onAuthStateChanged / onIdTokenChanged)"] -->|uid changes / logout| Clear["clearSessionState() -> userData, gpt, movies"]
    Auth -->|active uid| SyncHook["useSyncUserData (uid + online/offline listeners)"]
    SyncHook -->|includeMetadataChanges: true| FirestoreSDK["Firestore persistentLocalCache + Write Queue"]
    FirestoreSDK -->|snapshot + metadata| Guard["userDataSlice (ownerUid + preferencesUpdatedAt guards)"]
    Guard -->|hasPendingWrites: true| OfflineUI["SyncStatusBanner: Offline / Reconciling"]
    Guard -->|hasPendingWrites: false, !fromCache| Synced["syncStatus: synced, lastSyncedAt"]
    SyncHook -->|onError| Preserve["Preserve Cached Redux State + Surface Error + Retry"]
```

- **Native Offline Persistence (`src/utils/firebase.js`)**: Configured `initializeFirestore` with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` (with fallback to `getFirestore(app)` when `indexedDB` is unavailable) and optional emulator hooks (`VITE_USE_FIREBASE_EMULATOR === "true"`).
- **No Competing Mutation Retries (`src/services/firestoreService.js`)**: Mutations rely directly on Firestore's built-in persistent offline write queue (preventing duplicate writes such as duplicate `addDoc` search history entries). Bounded exponential backoff (`withFirestoreReadRetry`) is used strictly for idempotent reads (`getDoc`, `getDocs`).
- **Stale-Data Protection (`src/utils/userDataSlice.js`)**:
  - `ownerUid` verification rejects out-of-date snapshots from a prior user.
  - `preferencesUpdatedAt` prevents older cached snapshots (`fromCache: true && !hasPendingWrites`) from overwriting newer state, while preserving legitimate optimistic local writes (`hasPendingWrites: true`).
- **Actionable Error & Sync Status UI (`src/components/SyncStatusBanner.jsx`)**:
  - Displays non-intrusive offline, pending-reconciliation, and error+retry banners without wiping existing cached data.
  - All write callers (`MyList.jsx`, `Profile.jsx`, `MovieDetailsModal.jsx`, `AiRecommendationCard.jsx`, `useAiDiscovery.js`) surface write failures via Redux `setSyncError` and toast notifications.

---

## 6. Files Created and Modified

### Created Files
- `src/components/SyncStatusBanner.jsx` — Offline, pending-sync, and error-retry UI banner.
- `src/__tests__/authContext.test.jsx` — Account switching (User A &rarr; User B without refresh), logout cleanup, and expired session tests.
- `src/__tests__/aiServiceTokenRetry.test.js` — Single forced 401 token-refresh retry and non-401 boundary tests.
- `src/__tests__/syncUserData.test.jsx` — Listener error preservation, offline pending writes, reconnection reconciliation, and retry tests.
- `src/__tests__/firestoreRules.test.js` — Static verification of `firestore.rules` ownership, allowlists, immutability, and default deny.
- `phase5_architecture_report.md` — Phase 5 technical report.

### Modified Files
- `firestore.rules` — Enforced strict schema/field validation and backward-compatible owner security rules.
- `firebase.json` — Registered `firestore.rules` and local emulator ports.
- `server/middleware/auth.js` — Disallowed dev bypass when service account credentials are present.
- `src/utils/firebase.js` — Enabled multi-tab `persistentLocalCache` and optional emulator connections.
- `src/services/firestoreService.js` — Added `normalizeTimestamp`, `withFirestoreReadRetry`, `writeBatch` atomic clears, metadata-aware `onSnapshot` listeners, selective `createUserDocument` writes, and explicit error propagation.
- `src/utils/userDataSlice.js` — Added `ownerUid`, `syncStatus`, `syncError`, `hasPendingWrites`, `isOnline`, `lastSyncedAt`, `preferencesUpdatedAt`, and stale-snapshot guards.
- `src/hooks/useSyncUserData.js` — Added online/offline listeners, UID scoping, metadata forwarding, listener error preservation, and retry triggers.
- `src/context/AuthContext.jsx` — Added cross-account cleanup, `onIdTokenChanged` monitoring, and `netflixgpt:session-expired` handling.
- `src/services/aiService.js` — Added single forced token-refresh retry on `401`.
- `src/components/Body.jsx`, `Login.jsx`, `MyList.jsx`, `Profile.jsx`, `MovieDetailsModal.jsx`, `AiRecommendationCard.jsx`, `src/hooks/useAiDiscovery.js` — Mounted `SyncStatusBanner`, displayed `sessionError`, and surfaced Firestore write failures.
- `src/__tests__/firestoreService.test.js`, `src/__tests__/userDataSlice.test.js` — Expanded tests for retry, batch deletes, timestamp normalization, stale snapshots, and offline pending writes.

---

## 7. Verification Results

### ESLint (`npm run lint`)
- **Result:** Passed with **0 errors, 0 warnings**.

### Vitest (`npm run test`)
- **Result:** **19 test files passed, 82 tests passed** in `15.45s`:
  - `userDataSlice.test.js` (11 tests)
  - `validate.test.js` (4 tests)
  - `tmdbPagination.test.js` (4 tests)
  - `firestoreService.test.js` (14 tests)
  - `reduxSlices.test.js` (7 tests)
  - `heroVideoControls.test.jsx` (3 tests)
  - `authContext.test.jsx` (3 tests)
  - `routeGuards.test.jsx` (4 tests)
  - `syncUserData.test.jsx` (2 tests)
  - `aiRecommendationRendering.test.jsx` (4 tests)
  - `movieDetailsModal.test.jsx` (3 tests)
  - `app.test.jsx` (1 test)
  - `aiPersonalizationFlow.test.jsx` (2 tests)
  - `myList.test.jsx` (4 tests)
  - `profile.test.jsx` (3 tests)
  - `firestoreRules.test.js` (4 tests)
  - `aiServiceTokenRetry.test.js` (3 tests)
  - `aiParserAndValidation.test.js` (5 tests)
  - `server.test.js` (1 test)

### Production Build (`npm run build`)
- **Result:** `vite build` succeeded cleanly in **3.79s** (`2140 modules transformed`, outputs in `dist/`).

---

## 8. Known Limitations

1. **Firebase Emulator Suite Not Available Locally**: `firebase` CLI is not installed globally and local Java is `1.8.0_251` (Firebase Emulator Suite requires Firebase CLI + Java 11+/21+). Consequently, `firestore.rules` was verified via static assertion tests (`firestoreRules.test.js`) rather than live emulator runtime execution (`@firebase/rules-unit-testing`).
2. **Vendor Bundle Chunk Size**: `dist/assets/index-*.js` is `765.44 kB` (`238.59 kB` gzip) because Firebase Auth/Firestore + Redux/Router share the main vendor chunk. Adding Vite `manualChunks` in Phase 6 will eliminate the >500 kB chunk warning.
3. **Production Deployment Pending**: Rules (`firestore.rules`) and `.env` production secrets have not been deployed to Firebase per safety constraints.

---

## 9. Manual Testing Instructions

1. **Multi-Account Isolation**:
   - Sign in as User A, save movies to My List, configure Discovery Preferences on `/profile`, and run an AI Search.
   - Sign out and immediately sign in as User B in the same browser tab (no refresh). Verify User B sees zero cached items, preferences, or AI results from User A.
2. **Offline Persistence & Reconciliation**:
   - Enable **Offline** in Chrome DevTools &rarr; Network while signed in on `/browse` or `/my-list`.
   - Toggle a movie in My List or Favorites. Confirm `SyncStatusBanner` shows *"You are offline. Pending changes are saved locally..."* and the UI updates immediately.
   - Switch back to **Online** and confirm the banner transitions through *"Reconciling pending changes..."* and disappears once Firestore confirms the write.
3. **Firestore Security Rules (with Firebase Emulator)**:
   - Install `firebase-tools` (with Java 11+) and run `firebase emulators:start --only auth,firestore` with `VITE_USE_FIREBASE_EMULATOR=true` in `.env` to test cross-user reads/writes and invalid schema rejections live.

---

## 10. Recommended Phase 6 Work

1. **Production Deployment & CI/CD**: Deploy `firestore.rules`, configure Firebase Hosting + Express/Cloud Run backend with `FIREBASE_SERVICE_ACCOUNT_KEY`, and add emulator-backed CI rules tests.
2. **Bundle Optimization (`manualChunks`)**: Split `firebase/auth`, `firebase/firestore`, and `react-router-dom` into separate cacheable chunks in `vite.config.js`.
3. **End-to-End Playwright Suite**: Add automated browser E2E tests covering auth flows, offline-to-online reconciliation, and AI discovery against Firebase Emulators.
