import { useEffect } from "react";
import { API_OPTIONS, TMDB_BASE_URL } from "../utils/constants";
import { useDispatch, useSelector } from "react-redux";
import { addUpComingMovies } from "../utils/moviesSlice";

const useUpComingMovies = () => {
  const dispatch = useDispatch();
  const upComingMovies = useSelector((store) => store.movies.upComingMovies);

  useEffect(() => {
    if (upComingMovies && upComingMovies.length > 0) return;

    let isMounted = true;

    const getUpComingMovies = async () => {
      try {
        const response = await fetch(
          `${TMDB_BASE_URL}/movie/upcoming?page=1`,
          API_OPTIONS
        );
        if (!response.ok) throw new Error("Failed to fetch upcoming movies");
        const json = await response.json();
        if (isMounted && json.results) {
          dispatch(addUpComingMovies(json.results));
        }
      } catch (error) {
        console.error("[TMDB] Error fetching upcoming movies:", error.message);
      }
    };

    getUpComingMovies();

    return () => {
      isMounted = false;
    };
  }, [dispatch, upComingMovies]);
};

export default useUpComingMovies;
