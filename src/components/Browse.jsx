import React, { Suspense, lazy } from "react";
import Header from "./Header";
import SecondaryContainer from "./SecondaryContainer";
import MainContainer from "./MainContainer";
import useNowPlayingMovies from "../hooks/useNowPlayingMovies";
import usePopularMovies from "../hooks/usePopularMovies";
import useTopRatedMovies from "../hooks/useTopRatedMovies";
import useUpComingMovies from "../hooks/useUpComingMovies";
import { useSelector } from "react-redux";

const GptSearch = lazy(() => import("./GptSearch"));
const MovieDetailsModal = lazy(() => import("./MovieDetailsModal"));

const Browse = () => {
  const showGptSearch = useSelector((store) => store.gpt.showGptSearch);
  const selectedMovieId = useSelector((store) => store.movies.selectedMovieId);

  // Fetch TMDB collections
  useNowPlayingMovies();
  usePopularMovies();
  useTopRatedMovies();
  useUpComingMovies();

  return (
    <div className="relative min-h-screen bg-black text-white selection:bg-red-600">
      <Header />
      {selectedMovieId && (
        <Suspense fallback={null}>
          <MovieDetailsModal />
        </Suspense>
      )}
      {showGptSearch ? (
        <Suspense
          fallback={
            <div className="pt-36 flex justify-center">
              <div className="w-10 h-10 border-4 border-neutral-800 border-t-purple-600 rounded-full animate-spin" />
            </div>
          }
        >
          <GptSearch />
        </Suspense>
      ) : (
        <main className="pb-16">
          <MainContainer />
          <SecondaryContainer />
        </main>
      )}
    </div>
  );
};

export default Browse;
