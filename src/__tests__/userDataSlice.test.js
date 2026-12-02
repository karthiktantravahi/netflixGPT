import { describe, it, expect } from "vitest";
import userDataReducer, {
  setWatchlist,
  addToWatchlistState,
  removeFromWatchlistState,
  setFavorites,
  addToFavoritesState,
  removeFromFavoritesState,
  setPreferences,
  updatePreferencesState,
  setWatchHistory,
  addToWatchHistoryState,
  removeFromWatchHistoryState,
  clearWatchHistoryState,
  setSearchHistory,
  clearSearchHistoryState,
  clearUserDataState,
} from "../utils/userDataSlice";
import { DEFAULT_USER_PREFERENCES } from "../utils/constants";

describe("userDataSlice Redux State", () => {
  const initial = {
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

  it("handles initial state", () => {
    expect(userDataReducer(undefined, { type: "unknown" })).toEqual(initial);
  });

  it("handles setWatchlist with deduplication", () => {
    const movies = [
      { id: 1, title: "Inception" },
      { id: "1", title: "Inception Duplicate" },
      { id: 2, title: "Dune" },
    ];
    const state = userDataReducer(initial, setWatchlist(movies));
    expect(state.watchlist).toHaveLength(2);
    expect(state.isWatchlistLoaded).toBe(true);
  });

  it("handles addToWatchlistState without duplicates", () => {
    const movie = { id: 10, title: "Interstellar" };
    const state1 = userDataReducer(initial, addToWatchlistState(movie));
    expect(state1.watchlist).toHaveLength(1);
    expect(state1.watchlist[0].title).toBe("Interstellar");

    // Add duplicate (even with string ID)
    const state2 = userDataReducer(
      state1,
      addToWatchlistState({ id: "10", title: "Interstellar" })
    );
    expect(state2.watchlist).toHaveLength(1);
  });

  it("handles removeFromWatchlistState", () => {
    const stateWithItem = {
      ...initial,
      watchlist: [{ id: 10, title: "Interstellar" }, { id: 20, title: "Dune" }],
    };

    const nextState = userDataReducer(stateWithItem, removeFromWatchlistState(10));
    expect(nextState.watchlist).toHaveLength(1);
    expect(nextState.watchlist[0].id).toBe(20);
  });

  it("handles setFavorites and add/remove favorites", () => {
    const fav = { id: 55, title: "The Dark Knight" };
    const state1 = userDataReducer(initial, setFavorites([fav]));
    expect(state1.favorites).toHaveLength(1);
    expect(state1.isFavoritesLoaded).toBe(true);

    const fav2 = { id: 56, title: "Memento" };
    const state2 = userDataReducer(state1, addToFavoritesState(fav2));
    expect(state2.favorites).toHaveLength(2);

    const state3 = userDataReducer(state2, removeFromFavoritesState(55));
    expect(state3.favorites).toHaveLength(1);
    expect(state3.favorites[0].id).toBe(56);
  });

  it("handles setPreferences and updatePreferencesState", () => {
    const state1 = userDataReducer(
      initial,
      setPreferences({ favoriteGenres: ["Sci-Fi", "Thriller"], lang: "hindi" })
    );
    expect(state1.isPreferencesLoaded).toBe(true);
    expect(state1.preferences.favoriteGenres).toEqual(["Sci-Fi", "Thriller"]);
    expect(state1.preferences.lang).toBe("hindi");

    const state2 = userDataReducer(
      state1,
      updatePreferencesState({ preferredDecade: "2010s" })
    );
    expect(state2.preferences.preferredDecade).toBe("2010s");
    expect(state2.preferences.favoriteGenres).toEqual(["Sci-Fi", "Thriller"]);
  });

  it("handles watchHistory deduplication, removal, and clearing", () => {
    const state1 = userDataReducer(
      initial,
      setWatchHistory([
        { id: 1, title: "Arrival" },
        { id: 2, title: "Tenet" },
      ])
    );
    expect(state1.isHistoryLoaded).toBe(true);
    expect(state1.watchHistory).toHaveLength(2);

    // Re-watching movie 2 moves it to top without creating a duplicate
    const state2 = userDataReducer(
      state1,
      addToWatchHistoryState({ id: 2, title: "Tenet" })
    );
    expect(state2.watchHistory).toHaveLength(2);
    expect(state2.watchHistory[0].id).toBe(2);

    const state3 = userDataReducer(state2, removeFromWatchHistoryState(1));
    expect(state3.watchHistory).toHaveLength(1);

    const state4 = userDataReducer(state3, clearWatchHistoryState());
    expect(state4.watchHistory).toEqual([]);
  });

  it("handles clearSearchHistoryState and clearUserDataState", () => {
    const dirtyState = {
      watchlist: [{ id: 1 }],
      favorites: [{ id: 2 }],
      watchHistory: [{ id: 3 }],
      searchHistory: [{ id: "q1" }],
      preferences: { ...DEFAULT_USER_PREFERENCES, lang: "japanese" },
      profileCreatedAt: 123456,
      isWatchlistLoaded: true,
      isFavoritesLoaded: true,
      isHistoryLoaded: true,
      isPreferencesLoaded: true,
    };

    const afterSearchClear = userDataReducer(
      userDataReducer(dirtyState, setSearchHistory([{ id: "q2" }])),
      clearSearchHistoryState()
    );
    expect(afterSearchClear.searchHistory).toEqual([]);

    const cleaned = userDataReducer(dirtyState, clearUserDataState());
    expect(cleaned).toEqual(initial);
  });
});
