import { useEffect } from "react";
import { API_OPTIONS, TMDB_BASE_URL } from "../utils/constants";
import { useDispatch, useSelector } from "react-redux";
import { addPopularMovies } from "../utils/moviesSlice";

const usePopularMovies = () => {
  const dispatch = useDispatch();
  const popularMovies = useSelector((store) => store.movies.popularMovies);

  useEffect(() => {
    if (popularMovies && popularMovies.length > 0) return;

    let isMounted = true;

    const getPopularMovies = async () => {
      try {
        const response = await fetch(
          `${TMDB_BASE_URL}/movie/popular?page=1`,
          API_OPTIONS
        );
        if (!response.ok) throw new Error("Failed to fetch popular movies");
        const json = await response.json();
        if (isMounted && json.results) {
          dispatch(addPopularMovies(json.results));
        }
      } catch (error) {
        console.error("[TMDB] Error fetching popular movies:", error.message);
      }
    };

    getPopularMovies();

    return () => {
      isMounted = false;
    };
  }, [dispatch, popularMovies]);
};

export default usePopularMovies;
