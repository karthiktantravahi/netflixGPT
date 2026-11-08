import { createSlice } from "@reduxjs/toolkit";

const userDataSlice = createSlice({
  name: "userData",
  initialState: {
    watchlist: [],
    favorites: [],
    watchHistory: [],
    searchHistory: [],
    isWatchlistLoaded: false,
    isFavoritesLoaded: false,
  },
  reducers: {
    setWatchlist: (state, action) => {
      state.watchlist = action.payload || [];
      state.isWatchlistLoaded = true;
    },
    setFavorites: (state, action) => {
      state.favorites = action.payload || [];
      state.isFavoritesLoaded = true;
    },
    setWatchHistory: (state, action) => {
      state.watchHistory = action.payload || [];
    },
    setSearchHistory: (state, action) => {
      state.searchHistory = action.payload || [];
    },
    addToWatchlistState: (state, action) => {
      const exists = state.watchlist.some((m) => m.id === action.payload.id);
      if (!exists) {
        state.watchlist.unshift(action.payload);
      }
    },
    removeFromWatchlistState: (state, action) => {
      state.watchlist = state.watchlist.filter((m) => m.id !== action.payload);
    },
    addToFavoritesState: (state, action) => {
      const exists = state.favorites.some((m) => m.id === action.payload.id);
      if (!exists) {
        state.favorites.unshift(action.payload);
      }
    },
    removeFromFavoritesState: (state, action) => {
      state.favorites = state.favorites.filter((m) => m.id !== action.payload);
    },
    clearUserDataState: (state) => {
      state.watchlist = [];
      state.favorites = [];
      state.watchHistory = [];
      state.searchHistory = [];
      state.isWatchlistLoaded = false;
      state.isFavoritesLoaded = false;
    },
  },
});

export const {
  setWatchlist,
  setFavorites,
  setWatchHistory,
  setSearchHistory,
  addToWatchlistState,
  removeFromWatchlistState,
  addToFavoritesState,
  removeFromFavoritesState,
  clearUserDataState,
} = userDataSlice.actions;

export default userDataSlice.reducer;
