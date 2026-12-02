import { createSlice } from "@reduxjs/toolkit";
import { DEFAULT_USER_PREFERENCES } from "./constants";

const createInitialState = () => ({
  ownerUid: null,
  watchlist: [],
  favorites: [],
  watchHistory: [],
  searchHistory: [],
  preferences: { ...DEFAULT_USER_PREFERENCES },
  preferencesUpdatedAt: 0,
  profileCreatedAt: null,
  isWatchlistLoaded: false,
  isFavoritesLoaded: false,
  isHistoryLoaded: false,
  isPreferencesLoaded: false,
  syncStatus: "idle", // "idle" | "syncing" | "synced" | "offline" | "error"
  syncError: null,
  hasPendingWrites: false,
  isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
  lastSyncedAt: null,
  syncRetryTrigger: 0,
});

function deduplicateById(items = []) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (!item || item.id === undefined || item.id === null) continue;
    const key = String(item.id);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

function isSnapshotForCurrentOwner(state, payloadUid) {
  if (!payloadUid || !state.ownerUid) return true;
  return payloadUid === state.ownerUid;
}

function applySnapshotMeta(state, meta) {
  if (!meta) return;
  if (meta.hasPendingWrites) {
    state.hasPendingWrites = true;
    state.syncStatus = state.isOnline ? "syncing" : "offline";
  } else if (!meta.fromCache) {
    state.hasPendingWrites = false;
    state.lastSyncedAt = Date.now();
    if (state.isOnline) {
      state.syncStatus = "synced";
      state.syncError = null;
    }
  } else if (state.isOnline && state.syncStatus === "syncing") {
    state.syncStatus = "synced";
  }
}

const userDataSlice = createSlice({
  name: "userData",
  initialState: createInitialState(),
  reducers: {
    setSyncOwner: (state, action) => {
      const nextUid = action.payload || null;
      if (state.ownerUid !== nextUid) {
        const isOnline = state.isOnline;
        Object.assign(state, createInitialState(), {
          ownerUid: nextUid,
          isOnline,
          syncStatus: nextUid ? (isOnline ? "syncing" : "offline") : "idle",
        });
      }
    },
    setWatchlist: (state, action) => {
      const isStructured =
        action.payload && !Array.isArray(action.payload) && "items" in action.payload;
      const items = isStructured ? action.payload.items : action.payload;
      const uid = isStructured ? action.payload.uid : null;
      const meta = isStructured ? action.payload.meta : null;

      if (!isSnapshotForCurrentOwner(state, uid)) return;

      state.watchlist = deduplicateById(items || []);
      state.isWatchlistLoaded = true;
      applySnapshotMeta(state, meta);
    },
    setFavorites: (state, action) => {
      const isStructured =
        action.payload && !Array.isArray(action.payload) && "items" in action.payload;
      const items = isStructured ? action.payload.items : action.payload;
      const uid = isStructured ? action.payload.uid : null;
      const meta = isStructured ? action.payload.meta : null;

      if (!isSnapshotForCurrentOwner(state, uid)) return;

      state.favorites = deduplicateById(items || []);
      state.isFavoritesLoaded = true;
      applySnapshotMeta(state, meta);
    },
    setWatchHistory: (state, action) => {
      const isStructured =
        action.payload && !Array.isArray(action.payload) && "items" in action.payload;
      const items = isStructured ? action.payload.items : action.payload;
      const uid = isStructured ? action.payload.uid : null;
      const meta = isStructured ? action.payload.meta : null;

      if (!isSnapshotForCurrentOwner(state, uid)) return;

      state.watchHistory = deduplicateById(items || []);
      state.isHistoryLoaded = true;
      applySnapshotMeta(state, meta);
    },
    setSearchHistory: (state, action) => {
      const isStructured =
        action.payload && !Array.isArray(action.payload) && "items" in action.payload;
      const items = isStructured ? action.payload.items : action.payload;
      const uid = isStructured ? action.payload.uid : null;
      const meta = isStructured ? action.payload.meta : null;

      if (!isSnapshotForCurrentOwner(state, uid)) return;

      state.searchHistory = items || [];
      applySnapshotMeta(state, meta);
    },
    setPreferences: (state, action) => {
      const payload = action.payload || {};
      const isStructured = "preferences" in payload;
      const prefs = isStructured ? payload.preferences : payload;
      const uid = isStructured ? payload.uid : null;
      const meta = isStructured ? payload.meta : null;
      const incomingUpdatedAt = isStructured
        ? payload.updatedAt || 0
        : prefs?.updatedAt || 0;

      if (!isSnapshotForCurrentOwner(state, uid)) return;

      // Stale-data guard: never overwrite newer state with an older cached snapshot
      // unless it carries a legitimate local pending write.
      if (
        meta?.fromCache &&
        !meta?.hasPendingWrites &&
        state.preferencesUpdatedAt > 0 &&
        incomingUpdatedAt > 0 &&
        incomingUpdatedAt < state.preferencesUpdatedAt
      ) {
        return;
      }

      state.preferences = {
        ...DEFAULT_USER_PREFERENCES,
        ...(prefs || {}),
      };
      if (incomingUpdatedAt > state.preferencesUpdatedAt) {
        state.preferencesUpdatedAt = incomingUpdatedAt;
      }
      state.isPreferencesLoaded = true;
      applySnapshotMeta(state, meta);
    },
    updatePreferencesState: (state, action) => {
      state.preferences = {
        ...state.preferences,
        ...(action.payload || {}),
      };
      state.preferencesUpdatedAt = Date.now();
    },
    setProfileMeta: (state, action) => {
      if (!isSnapshotForCurrentOwner(state, action.payload?.uid)) return;
      state.profileCreatedAt = action.payload?.createdAt || null;
    },
    addToWatchlistState: (state, action) => {
      if (!action.payload?.id) return;
      const exists = state.watchlist.some(
        (m) => String(m.id) === String(action.payload.id)
      );
      if (!exists) {
        state.watchlist.unshift(action.payload);
      }
    },
    removeFromWatchlistState: (state, action) => {
      state.watchlist = state.watchlist.filter(
        (m) => String(m.id) !== String(action.payload)
      );
    },
    addToFavoritesState: (state, action) => {
      if (!action.payload?.id) return;
      const exists = state.favorites.some(
        (m) => String(m.id) === String(action.payload.id)
      );
      if (!exists) {
        state.favorites.unshift(action.payload);
      }
    },
    removeFromFavoritesState: (state, action) => {
      state.favorites = state.favorites.filter(
        (m) => String(m.id) !== String(action.payload)
      );
    },
    addToWatchHistoryState: (state, action) => {
      if (!action.payload?.id) return;
      const filtered = state.watchHistory.filter(
        (m) => String(m.id) !== String(action.payload.id)
      );
      state.watchHistory = [action.payload, ...filtered].slice(0, 20);
    },
    removeFromWatchHistoryState: (state, action) => {
      state.watchHistory = state.watchHistory.filter(
        (m) => String(m.id) !== String(action.payload)
      );
    },
    clearWatchHistoryState: (state) => {
      state.watchHistory = [];
    },
    clearSearchHistoryState: (state) => {
      state.searchHistory = [];
    },
    setOnlineStatus: (state, action) => {
      const online = Boolean(action.payload);
      state.isOnline = online;
      if (!online) {
        state.syncStatus = "offline";
      } else if (state.ownerUid) {
        state.syncStatus = state.hasPendingWrites ? "syncing" : "synced";
        state.syncError = null;
      }
    },
    setSyncStatus: (state, action) => {
      state.syncStatus = action.payload;
      if (action.payload === "synced") {
        state.syncError = null;
      }
    },
    setSyncError: (state, action) => {
      state.syncError = action.payload || "Synchronization error occurred.";
      state.syncStatus = state.isOnline ? "error" : "offline";
    },
    clearSyncError: (state) => {
      state.syncError = null;
      if (state.ownerUid) {
        state.syncStatus = state.isOnline
          ? state.hasPendingWrites
            ? "syncing"
            : "synced"
          : "offline";
      }
    },
    triggerSyncRetry: (state) => {
      state.syncError = null;
      state.syncStatus = state.isOnline ? "syncing" : "offline";
      state.syncRetryTrigger += 1;
    },
    clearUserDataState: (state) => ({
      ...createInitialState(),
      isOnline: state.isOnline,
    }),
  },
});

export const {
  setSyncOwner,
  setWatchlist,
  setFavorites,
  setWatchHistory,
  setSearchHistory,
  setPreferences,
  updatePreferencesState,
  setProfileMeta,
  addToWatchlistState,
  removeFromWatchlistState,
  addToFavoritesState,
  removeFromFavoritesState,
  addToWatchHistoryState,
  removeFromWatchHistoryState,
  clearWatchHistoryState,
  clearSearchHistoryState,
  setOnlineStatus,
  setSyncStatus,
  setSyncError,
  clearSyncError,
  triggerSyncRetry,
  clearUserDataState,
} = userDataSlice.actions;

export default userDataSlice.reducer;
