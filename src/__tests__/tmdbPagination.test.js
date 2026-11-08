import { describe, it, expect } from "vitest";
import moviesReducer, {
  addPopularMovies,
  appendPopularMovies,
  appendTopRatedMovies,
  appendUpComingMovies,
  setFetchingMore,
} from "../utils/moviesSlice";

describe("TMDB Pagination and Deduplication (moviesSlice)", () => {
  const initial = {
    nowPlayingMovies: null,
    popularMovies: [{ id: 1, title: "Movie 1" }, { id: 2, title: "Movie 2" }],
    popularPage: 1,
    topRatedMovies: [{ id: 10, title: "Top 10" }],
    topRatedPage: 1,
    upComingMovies: [{ id: 20, title: "Upcoming 20" }],
    upcomingPage: 1,
    trailerVideo: null,
    selectedMovieId: null,
    isFetchingMore: {
      popular: false,
      topRated: false,
      upcoming: false,
    },
  };

  it("appendPopularMovies increments page and deduplicates existing items", () => {
    const newBatch = [
      { id: 2, title: "Movie 2 Duplicate" }, // duplicate ID
      { id: 3, title: "Movie 3" }, // new
      { id: 4, title: "Movie 4" }, // new
    ];

    const state = moviesReducer(initial, appendPopularMovies(newBatch));

    expect(state.popularPage).toBe(2);
    expect(state.popularMovies).toHaveLength(4); // 1, 2, 3, 4
    expect(state.popularMovies.map((m) => m.id)).toEqual([1, 2, 3, 4]);
    expect(state.isFetchingMore.popular).toBe(false);
  });

  it("appendTopRatedMovies deduplicates and increments topRatedPage", () => {
    const newBatch = [
      { id: 10, title: "Top 10 Duplicate" },
      { id: 11, title: "Top 11" },
    ];

    const state = moviesReducer(initial, appendTopRatedMovies(newBatch));
    expect(state.topRatedPage).toBe(2);
    expect(state.topRatedMovies).toHaveLength(2);
    expect(state.topRatedMovies.map((m) => m.id)).toEqual([10, 11]);
  });

  it("appendUpComingMovies deduplicates and increments upcomingPage", () => {
    const newBatch = [
      { id: 20, title: "Upcoming 20 Duplicate" },
      { id: 21, title: "Upcoming 21" },
    ];

    const state = moviesReducer(initial, appendUpComingMovies(newBatch));
    expect(state.upcomingPage).toBe(2);
    expect(state.upComingMovies).toHaveLength(2);
    expect(state.upComingMovies.map((m) => m.id)).toEqual([20, 21]);
  });

  it("setFetchingMore updates status for specific category", () => {
    const state1 = moviesReducer(
      initial,
      setFetchingMore({ category: "popular", status: true })
    );
    expect(state1.isFetchingMore.popular).toBe(true);
    expect(state1.isFetchingMore.topRated).toBe(false);

    const state2 = moviesReducer(
      state1,
      setFetchingMore({ category: "popular", status: false })
    );
    expect(state2.isFetchingMore.popular).toBe(false);
  });
});
