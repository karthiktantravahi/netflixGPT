import React from "react";
import GptSearchBar from "./GptSearchBar";
import GptMovieSuggestions from "./GptMovieSuggestions";
import { LOGIN_BACKGROUND } from "../utils/constants";

const GptSearch = () => {
  return (
    <div className="relative min-h-screen w-full">
      <div className="fixed inset-0 -z-10">
        <img
          className="h-full w-full object-cover"
          src={LOGIN_BACKGROUND}
          alt="background"
        />
        <div className="absolute inset-0 bg-black/75" />
      </div>
      <div className="relative z-10 pb-16">
        <GptSearchBar />
        <GptMovieSuggestions />
      </div>
    </div>
  );
};

export default GptSearch;
