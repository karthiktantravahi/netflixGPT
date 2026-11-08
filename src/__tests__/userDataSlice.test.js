import { describe, it, expect } from "vitest";
import userDataReducer, {
  setWatchlist,
  addToWatchlistState,
  removeFromWatchlistState,
  setFavorites,
  addToFavoritesState,
  removeFromFavoritesState,
  clearUserDataState,
} from "../utils/userDataSlice";

describe("userDataSlice Redux State", () => {
  const initial = {
    watchlist: [],
    favorites: [],
    watchHistory: [],
    searchHistory: [],
    isWatchlistLoaded: false,
    isFavoritesLoaded: false,
  };

  it("handles initial state", () => {
    expect(userDataReducer(undefined, { type: "unknown" })).toEqual(initial);
  });

  it("handles setWatchlist", () => {
    const movies = [{ id: 1, title: "Inception" }];
    const state = userDataReducer(initial, setWatchlist(movies));
    expect(state.watchlist).toEqual(movies);
    expect(state.isWatchlistLoaded).toBe(true);
  });

  it("handles addToWatchlistState without duplicates", () => {
    const movie = { id: 10, title: "Interstellar" };
    const state1 = userDataReducer(initial, addToWatchlistState(movie));
    expect(state1.watchlist).toHaveLength(1);
    expect(state1.watchlist[0].title).toBe("Interstellar");

    // Add duplicate
    const state2 = userDataReducer(state1, addToWatchlistState(movie));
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

    const fav2 = { id: 56, title: "Memento" };
    const state2 = userDataReducer(state1, addToFavoritesState(fav2));
    expect(state2.favorites).toHaveLength(2);

    const state3 = userDataReducer(state2, removeFromFavoritesState(55));
    expect(state3.favorites).toHaveLength(1);
    expect(state3.favorites[0].id).toBe(56);
  });

  it("handles clearUserDataState", () => {
    const dirtyState = {
      watchlist: [{ id: 1 }],
      favorites: [{ id: 2 }],
      watchHistory: [{ id: 3 }],
      searchHistory: [{ id: "q1" }],
      isWatchlistLoaded: true,
      isFavoritesLoaded: true,
    };

    const cleaned = userDataReducer(dirtyState, clearUserDataState());
    expect(cleaned).toEqual(initial);
  });
});
