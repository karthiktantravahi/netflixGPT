import React from "react";
import { LOGO } from "../utils/constants";

const LoadingScreen = ({ message = "Loading Netflix GPT..." }) => {
  return (
    <div className="min-h-screen w-full bg-black flex flex-col items-center justify-center p-4 selection:bg-red-600">
      <div className="relative flex flex-col items-center">
        <img
          src={LOGO}
          alt="Netflix Logo"
          className="w-44 md:w-56 mb-8 animate-pulse drop-shadow-[0_0_20px_rgba(229,9,20,0.5)]"
        />

        {/* Netflix Red Spinner */}
        <div className="w-12 h-12 border-4 border-neutral-800 border-t-red-600 rounded-full animate-spin"></div>

        <p className="mt-6 text-sm text-gray-400 font-medium tracking-wide">
          {message}
        </p>
      </div>
    </div>
  );
};

export default LoadingScreen;
