import React from "react";
import Header from "./Header";
import SecondaryContainer from "./SecondaryContainer";
import MainContainer from "./MainContainer";
import GptSearch from "./GptSearch";
import MovieDetailsModal from "./MovieDetailsModal";
import useNowPlayingMovies from "../hooks/useNowPlayingMovies";
import usePopularMovies from "../hooks/usePopularMovies";
import useTopRatedMovies from "../hooks/useTopRatedMovies";
import useUpComingMovies from "../hooks/useUpComingMovies";
import useSyncUserData from "../hooks/useSyncUserData";
import { useSelector } from "react-redux";

const Browse = () => {
  const showGptSearch = useSelector((store) => store.gpt.showGptSearch);

  // Fetch TMDB collections
  useNowPlayingMovies();
  usePopularMovies();
  useTopRatedMovies();
  useUpComingMovies();

  // Sync user watchlist and favorites from Firestore
  useSyncUserData();

  return (
    <div className="relative min-h-screen bg-black text-white selection:bg-red-600">
      <Header />
      <MovieDetailsModal />
      {showGptSearch ? (
        <GptSearch />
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
