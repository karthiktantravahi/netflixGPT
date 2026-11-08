import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { API_OPTIONS, TMDB_BASE_URL } from "../utils/constants";
import {
  appendPopularMovies,
  appendTopRatedMovies,
  appendUpComingMovies,
  setFetchingMore,
} from "../utils/moviesSlice";

export const usePaginatedMovies = () => {
  const dispatch = useDispatch();
  const {
    popularPage,
    topRatedPage,
    upcomingPage,
    isFetchingMore,
  } = useSelector((state) => state.movies);

  const fetchNextPage = useCallback(
    async (category) => {
      if (isFetchingMore[category]) return;

      let endpoint = "";
      let nextPage = 1;
      let appendAction = null;

      if (category === "popular") {
        nextPage = (popularPage || 1) + 1;
        endpoint = "popular";
        appendAction = appendPopularMovies;
      } else if (category === "topRated") {
        nextPage = (topRatedPage || 1) + 1;
        endpoint = "top_rated";
        appendAction = appendTopRatedMovies;
      } else if (category === "upcoming") {
        nextPage = (upcomingPage || 1) + 1;
        endpoint = "upcoming";
        appendAction = appendUpComingMovies;
      } else {
        return;
      }

      dispatch(setFetchingMore({ category, status: true }));

      try {
        const response = await fetch(
          `${TMDB_BASE_URL}/movie/${endpoint}?page=${nextPage}`,
          API_OPTIONS
        );

        if (!response.ok) {
          throw new Error(`Failed to fetch next page for ${category}`);
        }

        const data = await response.json();
        const results = data.results || [];

        if (results.length > 0) {
          dispatch(appendAction(results));
        } else {
          dispatch(setFetchingMore({ category, status: false }));
        }
      } catch (error) {
        console.error(`[TMDB/PAGINATION] Error loading more for ${category}:`, error.message);
        dispatch(setFetchingMore({ category, status: false }));
      }
    },
    [dispatch, popularPage, topRatedPage, upcomingPage, isFetchingMore]
  );

  return { fetchNextPage, isFetchingMore };
};

export default usePaginatedMovies;
