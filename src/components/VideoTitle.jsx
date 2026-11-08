import React from "react";

const VideoTitle = ({ title, overview }) => {
  return (
    <div className="w-full aspect-video pt-[20%] px-6 md:px-16 absolute text-white bg-gradient-to-r from-black/80 via-black/40 to-transparent z-10 flex flex-col justify-center">
      <h1 className="text-2xl md:text-5xl font-extrabold max-w-xl drop-shadow-lg">
        {title}
      </h1>
      <p className="hidden md:inline-block py-4 text-sm md:text-base text-gray-200 max-w-lg line-clamp-3 drop-shadow">
        {overview}
      </p>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="button"
          className="bg-white hover:bg-gray-200 text-black font-semibold py-2 px-6 md:py-3 md:px-8 text-base md:text-lg rounded-md transition shadow flex items-center gap-2"
        >
          ▶ Play
        </button>
        <button
          type="button"
          className="bg-gray-600/70 hover:bg-gray-600/90 text-white font-semibold py-2 px-6 md:py-3 md:px-8 text-base md:text-lg rounded-md transition backdrop-blur-sm flex items-center gap-2"
        >
          ℹ More Info
        </button>
      </div>
    </div>
  );
};

export default VideoTitle;
