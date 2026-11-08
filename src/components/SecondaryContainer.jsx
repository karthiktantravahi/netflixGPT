import React from "react";
import { useSelector } from "react-redux";
import MovieList from "./MovieList";

const SecondaryContainer = () => {
  const movies = useSelector((store) => store.movies);

  return (
    movies?.nowPlayingMovies?.length > 0 && (
      <div className="bg-black">
        <div className="mt-0 md:-mt-52 pl-2 md:pl-8 relative z-20 space-y-4">
          <MovieList title="Now Playing" movies={movies.nowPlayingMovies} />
          <MovieList
            title="Popular on Netflix"
            category="popular"
            movies={movies.popularMovies}
          />
          <MovieList
            title="Critically Acclaimed & Top Rated"
            category="topRated"
            movies={movies.topRatedMovies}
          />
          <MovieList
            title="Upcoming Releases"
            category="upcoming"
            movies={movies.upComingMovies}
          />
        </div>
      </div>
    )
  );
};

export default SecondaryContainer;
