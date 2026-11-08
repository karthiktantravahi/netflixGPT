import React from "react";
import { useDispatch } from "react-redux";
import { setSelectedMovieId } from "../utils/moviesSlice";
import { Play, Info } from "lucide-react";

const VideoTitle = ({ title, overview, movieId }) => {
  const dispatch = useDispatch();

  const handleOpenDetails = () => {
    if (movieId) {
      dispatch(setSelectedMovieId(movieId));
    }
  };

  return (
    <div className="w-full aspect-video pt-[20%] px-6 md:px-16 absolute text-white bg-gradient-to-r from-black/90 via-black/40 to-transparent z-10 flex flex-col justify-center pointer-events-none">
      <h1 className="text-2xl sm:text-4xl md:text-6xl font-black max-w-xl drop-shadow-xl tracking-tight">
        {title}
      </h1>
      <p className="hidden md:inline-block py-4 text-sm md:text-base text-gray-200 max-w-lg line-clamp-3 drop-shadow">
        {overview}
      </p>

      <div className="flex items-center gap-3 pt-3 pointer-events-auto">
        <button
          type="button"
          onClick={handleOpenDetails}
          className="bg-white hover:bg-neutral-200 text-black font-bold py-2 px-6 md:py-3 md:px-8 text-sm md:text-base rounded-md transition shadow-lg flex items-center gap-2 transform hover:scale-105"
        >
          <Play className="w-4 h-4 md:w-5 md:h-5 fill-black" />
          <span>Play</span>
        </button>
        <button
          type="button"
          onClick={handleOpenDetails}
          className="bg-neutral-700/80 hover:bg-neutral-700 text-white font-semibold py-2 px-6 md:py-3 md:px-8 text-sm md:text-base rounded-md transition backdrop-blur-md flex items-center gap-2 transform hover:scale-105"
        >
          <Info className="w-4 h-4 md:w-5 md:h-5" />
          <span>More Info</span>
        </button>
      </div>
    </div>
  );
};

export default VideoTitle;
