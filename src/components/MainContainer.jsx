import React from "react";
import { useSelector } from "react-redux";
import VideoBackground from "./VideoBackground";
import VideoTitle from "./VideoTitle";

const MainContainer = () => {
  const movies = useSelector((store) => store.movies?.nowPlayingMovies);

  if (!movies || movies.length === 0) return null;

  const mainMovie = movies[0];
  const { original_title, overview, id, backdrop_path } = mainMovie;

  return (
    <div className="relative pt-[25%] md:pt-0 bg-black overflow-hidden">
      <VideoTitle title={original_title} overview={overview} movieId={id} />
      <VideoBackground movieId={id} backdropPath={backdrop_path} />
    </div>
  );
};

export default MainContainer;
