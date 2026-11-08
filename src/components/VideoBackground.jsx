import React from "react";
import { useSelector } from "react-redux";
import useMovieTrailer from "../hooks/useMovieTrailer";

const VideoBackground = ({ movieId }) => {
  const trailerVideo = useSelector((store) => store.movies?.trailerVideo);

  useMovieTrailer(movieId);

  if (!trailerVideo?.key) {
    return (
      <div className="w-full aspect-video bg-neutral-900 flex items-center justify-center text-gray-500">
        <span className="text-sm">Loading cinematic preview...</span>
      </div>
    );
  }

  return (
    <div className="w-full overflow-hidden">
      <iframe
        className="w-full aspect-video scale-125 md:scale-135 pointer-events-none"
        src={`https://www.youtube.com/embed/${trailerVideo.key}?autoplay=1&mute=1&controls=0&showinfo=0&modestbranding=1&rel=0&loop=1&playlist=${trailerVideo.key}&playsinline=1&iv_load_policy=3&disablekb=1&enablejsapi=1`}
        title="YouTube video player"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      ></iframe>
    </div>
  );
};

export default VideoBackground;
