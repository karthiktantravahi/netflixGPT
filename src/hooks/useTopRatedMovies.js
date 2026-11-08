import { useEffect } from "react";
import { API_OPTIONS, TMDB_BASE_URL } from "../utils/constants";
import { useDispatch, useSelector } from "react-redux";
import { addTopRatedMovies } from "../utils/moviesSlice";

const useTopRatedMovies = () => {
  const dispatch = useDispatch();
  const topRatedMovies = useSelector((store) => store.movies.topRatedMovies);

  useEffect(() => {
    if (topRatedMovies && topRatedMovies.length > 0) return;

    let isMounted = true;

    const getTopRatedMovies = async () => {
      try {
        const response = await fetch(
          `${TMDB_BASE_URL}/movie/top_rated?page=1`,
          API_OPTIONS
        );
        if (!response.ok) throw new Error("Failed to fetch top rated movies");
        const json = await response.json();
        if (isMounted && json.results) {
          dispatch(addTopRatedMovies(json.results));
        }
      } catch (error) {
        console.error("[TMDB] Error fetching top rated movies:", error.message);
      }
    };

    getTopRatedMovies();

    return () => {
      isMounted = false;
    };
  }, [dispatch, topRatedMovies]);
};

export default useTopRatedMovies;
