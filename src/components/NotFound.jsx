import React from "react";
import { Link } from "react-router-dom";
import { LOGO } from "../utils/constants";

const NotFound = () => {
  return (
    <div className="min-h-screen w-full bg-black text-white flex flex-col justify-between p-8">
      <div>
        <Link to="/">
          <img className="w-40" src={LOGO} alt="Netflix Logo" />
        </Link>
      </div>

      <div className="flex flex-col items-center justify-center text-center space-y-4 my-auto">
        <h1 className="text-6xl md:text-8xl font-black text-red-600 tracking-wider">
          404
        </h1>
        <h2 className="text-2xl md:text-4xl font-bold">Lost your way?</h2>
        <p className="text-gray-400 max-w-md">
          Sorry, we can&apos;t find that page. You&apos;ll find loads to explore on the home page.
        </p>
        <Link
          to="/"
          className="mt-4 px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-md transition shadow-lg"
        >
          Netflix Home
        </Link>
      </div>

      <div className="text-center text-gray-600 text-xs py-4">
        Netflix GPT &bull; Error Code 404
      </div>
    </div>
  );
};

export default NotFound;
