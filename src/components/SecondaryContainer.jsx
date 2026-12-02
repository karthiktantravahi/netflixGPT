import React from "react";
import { useSelector } from "react-redux";
import MovieList from "./MovieList";

const SecondaryContainer = () => {
  const nowPlayingMovies = useSelector(
    (store) => store.movies?.nowPlayingMovies
  );
  const popularMovies = useSelector((store) => store.movies?.popularMovies);
  const topRatedMovies = useSelector((store) => store.movies?.topRatedMovies);
  const upComingMovies = useSelector((store) => store.movies?.upComingMovies);

  if (!nowPlayingMovies || nowPlayingMovies.length === 0) return null;

  return (
    <div className="bg-black">
      <div className="mt-0 md:-mt-52 pl-2 md:pl-8 relative z-20 space-y-4">
        <MovieList title="Now Playing" movies={nowPlayingMovies} />
        <MovieList
          title="Popular on Netflix"
          category="popular"
          movies={popularMovies}
        />
        <MovieList
          title="Critically Acclaimed & Top Rated"
          category="topRated"
          movies={topRatedMovies}
        />
        <MovieList
          title="Upcoming Releases"
          category="upcoming"
          movies={upComingMovies}
        />
      </div>
    </div>
  );
};

export default SecondaryContainer;
