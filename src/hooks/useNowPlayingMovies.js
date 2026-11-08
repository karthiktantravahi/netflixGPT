import { useEffect } from "react";
import { API_OPTIONS, TMDB_BASE_URL } from "../utils/constants";
import { useDispatch, useSelector } from "react-redux";
import { addNowPlayingMovies } from "../utils/moviesSlice";

const useNowPlayingMovies = () => {
  const dispatch = useDispatch();
  const nowPlayingMovies = useSelector(
    (store) => store.movies.nowPlayingMovies
  );

  useEffect(() => {
    if (nowPlayingMovies && nowPlayingMovies.length > 0) return;

    let isMounted = true;

    const getNowPlayingMovies = async () => {
      try {
        const response = await fetch(
          `${TMDB_BASE_URL}/movie/now_playing?page=1`,
          API_OPTIONS
        );
        if (!response.ok) throw new Error("Failed to fetch now playing movies");
        const json = await response.json();
        if (isMounted && json.results) {
          dispatch(addNowPlayingMovies(json.results));
        }
      } catch (error) {
        console.error("[TMDB] Error fetching now playing movies:", error.message);
      }
    };

    getNowPlayingMovies();

    return () => {
      isMounted = false;
    };
  }, [dispatch, nowPlayingMovies]);
};

export default useNowPlayingMovies;
