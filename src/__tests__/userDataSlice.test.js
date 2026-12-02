import { describe, it, expect } from "vitest";
import userDataReducer, {
  setSyncOwner,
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
  setOnlineStatus,
  setSyncError,
  clearSyncError,
  triggerSyncRetry,
  clearUserDataState,
} from "../utils/userDataSlice";
import { DEFAULT_USER_PREFERENCES } from "../utils/constants";

describe("userDataSlice Redux State", () => {
  const initial = {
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
    syncStatus: "idle",
    syncError: null,
    hasPendingWrites: false,
    isOnline: true,
    lastSyncedAt: null,
    syncRetryTrigger: 0,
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

  it("rejects stale snapshots belonging to a different ownerUid", () => {
    const userBState = userDataReducer(initial, setSyncOwner("user-B"));
    const afterStaleUserASnapshot = userDataReducer(
      userBState,
      setWatchlist({
        uid: "user-A",
        items: [{ id: 99, title: "User A Movie" }],
        meta: { fromCache: false, hasPendingWrites: false },
      })
    );

    expect(afterStaleUserASnapshot.ownerUid).toBe("user-B");
    expect(afterStaleUserASnapshot.watchlist).toEqual([]);
    expect(afterStaleUserASnapshot.isWatchlistLoaded).toBe(false);
  });

  it("preserves pending offline writes and reconciles on server confirmation", () => {
    const userState = userDataReducer(initial, setSyncOwner("user-A"));
    const offlineState = userDataReducer(userState, setOnlineStatus(false));
    expect(offlineState.syncStatus).toBe("offline");

    // Local optimistic pending write arrives from cache while offline
    const pendingState = userDataReducer(
      offlineState,
      setWatchlist({
        uid: "user-A",
        items: [{ id: 101, title: "Dune" }],
        meta: { fromCache: true, hasPendingWrites: true },
      })
    );
    expect(pendingState.watchlist).toHaveLength(1);
    expect(pendingState.hasPendingWrites).toBe(true);
    expect(pendingState.syncStatus).toBe("offline");

    // Connectivity returns -> server-confirmed snapshot arrives
    const onlineState = userDataReducer(pendingState, setOnlineStatus(true));
    expect(onlineState.syncStatus).toBe("syncing");

    const reconciled = userDataReducer(
      onlineState,
      setWatchlist({
        uid: "user-A",
        items: [{ id: 101, title: "Dune" }],
        meta: { fromCache: false, hasPendingWrites: false },
      })
    );
    expect(reconciled.hasPendingWrites).toBe(false);
    expect(reconciled.syncStatus).toBe("synced");
    expect(reconciled.lastSyncedAt).not.toBeNull();
  });

  it("protects newer preferences against stale cached snapshots without dropping optimistic writes", () => {
    const base = userDataReducer(
      userDataReducer(initial, setSyncOwner("user-A")),
      setPreferences({
        uid: "user-A",
        preferences: { favoriteGenres: ["Sci-Fi"] },
        updatedAt: 2000,
        meta: { fromCache: false, hasPendingWrites: false },
      })
    );
    expect(base.preferences.favoriteGenres).toEqual(["Sci-Fi"]);
    expect(base.preferencesUpdatedAt).toBe(2000);

    // Older cached snapshot arrives -> must be ignored
    const afterStaleCache = userDataReducer(
      base,
      setPreferences({
        uid: "user-A",
        preferences: { favoriteGenres: ["Comedy"] },
        updatedAt: 1000,
        meta: { fromCache: true, hasPendingWrites: false },
      })
    );
    expect(afterStaleCache.preferences.favoriteGenres).toEqual(["Sci-Fi"]);

    // Legitimate optimistic pending write arrives -> must be preserved!
    const afterOptimisticWrite = userDataReducer(
      afterStaleCache,
      setPreferences({
        uid: "user-A",
        preferences: { favoriteGenres: ["Thriller"] },
        updatedAt: 0,
        meta: { fromCache: true, hasPendingWrites: true },
      })
    );
    expect(afterOptimisticWrite.preferences.favoriteGenres).toEqual(["Thriller"]);
    expect(afterOptimisticWrite.hasPendingWrites).toBe(true);
  });

  it("handles addToWatchlistState without duplicates", () => {
    const movie = { id: 10, title: "Interstellar" };
    const state1 = userDataReducer(initial, addToWatchlistState(movie));
    expect(state1.watchlist).toHaveLength(1);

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

  it("handles syncError, clearSyncError, triggerSyncRetry, and clearUserDataState", () => {
    const owned = userDataReducer(initial, setSyncOwner("user-A"));
    const errored = userDataReducer(owned, setSyncError("Permission denied"));
    expect(errored.syncStatus).toBe("error");
    expect(errored.syncError).toBe("Permission denied");

    const cleared = userDataReducer(errored, clearSyncError());
    expect(cleared.syncError).toBeNull();
    expect(cleared.syncStatus).toBe("synced");

    const retried = userDataReducer(errored, triggerSyncRetry());
    expect(retried.syncRetryTrigger).toBe(1);
    expect(retried.syncStatus).toBe("syncing");

    const afterSearchClear = userDataReducer(
      userDataReducer(errored, setSearchHistory([{ id: "q2" }])),
      clearSearchHistoryState()
    );
    expect(afterSearchClear.searchHistory).toEqual([]);

    const cleaned = userDataReducer(errored, clearUserDataState());
    expect(cleaned).toEqual(initial);
  });
});
