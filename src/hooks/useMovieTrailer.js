import { useEffect } from "react";
import { API_OPTIONS, TMDB_BASE_URL } from "../utils/constants";
import { addTrailerVideo } from "../utils/moviesSlice";
import { useDispatch } from "react-redux";

const useMovieTrailer = (movieId) => {
  const dispatch = useDispatch();

  useEffect(() => {
    if (!movieId) return;

    let isMounted = true;

    const getMovieVideos = async () => {
      try {
        const response = await fetch(
          `${TMDB_BASE_URL}/movie/${movieId}/videos?language=en-US`,
          API_OPTIONS
        );

        if (!response.ok) {
          throw new Error(`Failed to fetch videos for movie ${movieId}`);
        }

        const json = await response.json();
        const results = json.results || [];

        const trailers = results.filter((video) => video.type === "Trailer");
        const trailer = trailers.length > 0 ? trailers[0] : results[0] || null;

        if (isMounted && trailer) {
          dispatch(addTrailerVideo(trailer));
        }
      } catch (error) {
        console.error("[TMDB] Error fetching movie trailer:", error.message);
      }
    };

    getMovieVideos();

    return () => {
      isMounted = false;
    };
  }, [movieId, dispatch]);
};

export default useMovieTrailer;
