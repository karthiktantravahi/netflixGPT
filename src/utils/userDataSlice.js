import { createSlice } from "@reduxjs/toolkit";
import { DEFAULT_USER_PREFERENCES } from "./constants";

const initialState = {
  watchlist: [],
  favorites: [],
  watchHistory: [],
  searchHistory: [],
  preferences: { ...DEFAULT_USER_PREFERENCES },
  profileCreatedAt: null,
  isWatchlistLoaded: false,
  isFavoritesLoaded: false,
  isHistoryLoaded: false,
  isPreferencesLoaded: false,
};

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

const userDataSlice = createSlice({
  name: "userData",
  initialState,
  reducers: {
    setWatchlist: (state, action) => {
      state.watchlist = deduplicateById(action.payload || []);
      state.isWatchlistLoaded = true;
    },
    setFavorites: (state, action) => {
      state.favorites = deduplicateById(action.payload || []);
      state.isFavoritesLoaded = true;
    },
    setWatchHistory: (state, action) => {
      state.watchHistory = deduplicateById(action.payload || []);
      state.isHistoryLoaded = true;
    },
    setSearchHistory: (state, action) => {
      state.searchHistory = action.payload || [];
    },
    setPreferences: (state, action) => {
      state.preferences = {
        ...DEFAULT_USER_PREFERENCES,
        ...(action.payload || {}),
      };
      state.isPreferencesLoaded = true;
    },
    updatePreferencesState: (state, action) => {
      state.preferences = {
        ...state.preferences,
        ...(action.payload || {}),
      };
    },
    setProfileMeta: (state, action) => {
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
      // Move re-watched item to top without creating duplicates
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
    clearUserDataState: () => ({ ...initialState }),
  },
});

export const {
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
  clearUserDataState,
} = userDataSlice.actions;

export default userDataSlice.reducer;
