import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { LOGO, SUPPORTED_LANGUAGES, USER_AVATAR } from "../utils/constants";
import { toggleGptSearchView } from "../utils/gptSlice";
import { changeLanguage } from "../utils/configslice";
import { useAuth } from "../context/AuthContext";
import { Sparkles, User, Bookmark, Home } from "lucide-react";

const Header = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOutUser } = useAuth();
  const showGptSearch = useSelector((store) => store.gpt?.showGptSearch);

  const handleSignOut = async () => {
    try {
      await signOutUser();
      navigate("/");
    } catch (err) {
      console.error("[AUTH] Sign out error:", err);
    }
  };

  const handleGptSearchClick = () => {
    if (location.pathname !== "/browse") {
      navigate("/browse");
      if (!showGptSearch) {
        dispatch(toggleGptSearchView());
      }
    } else {
      dispatch(toggleGptSearchView());
    }
  };

  const handleLanguageChange = (e) => {
    dispatch(changeLanguage(e.target.value));
  };

  return (
    <header className="absolute top-0 left-0 w-full px-4 sm:px-8 md:px-12 py-3 bg-gradient-to-b from-black/95 via-black/50 to-transparent z-40 flex flex-col md:flex-row justify-between items-center gap-3">
      <div className="flex items-center gap-6">
        <Link to={user ? "/browse" : "/"}>
          <img
            className="w-32 sm:w-40 cursor-pointer object-contain"
            src={LOGO}
            alt="Netflix Logo"
          />
        </Link>

        {user && (
          <nav className="flex items-center gap-4 sm:gap-6 text-sm font-medium text-gray-300">
            <Link
              to="/browse"
              className={`hover:text-white transition flex items-center gap-1.5 ${
                location.pathname === "/browse" && !showGptSearch
                  ? "text-white font-bold"
                  : ""
              }`}
            >
              <Home className="w-4 h-4 hidden sm:inline" />
              <span>Home</span>
            </Link>

            <Link
              to="/my-list"
              className={`hover:text-white transition flex items-center gap-1.5 ${
                location.pathname === "/my-list" ? "text-white font-bold" : ""
              }`}
            >
              <Bookmark className="w-4 h-4 hidden sm:inline" />
              <span>My List</span>
            </Link>
          </nav>
        )}
      </div>

      {user && (
        <div className="flex items-center gap-3">
          {showGptSearch && (
            <select
              className="p-1.5 sm:p-2 bg-neutral-900 border border-neutral-700 text-white rounded-lg text-xs sm:text-sm focus:outline-none cursor-pointer"
              onChange={handleLanguageChange}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.identifier} value={lang.identifier}>
                  {lang.name}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleGptSearchClick}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 shadow-md ${
              showGptSearch
                ? "bg-neutral-800 hover:bg-neutral-700 text-white border border-neutral-700"
                : "bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white"
            }`}
          >
            <Sparkles className="w-4 h-4 text-purple-300" />
            <span>{showGptSearch ? "Normal View" : "AI Search"}</span>
          </button>

          <Link
            to="/profile"
            className="flex items-center gap-2 hover:opacity-85 transition group p-1"
            title="User Profile"
          >
            <img
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-md border border-neutral-700 group-hover:border-red-600 object-cover"
              alt="Avatar"
              src={user.photoURL || USER_AVATAR}
              onError={(e) => {
                e.currentTarget.src = USER_AVATAR;
              }}
            />
          </Link>

          <button
            onClick={handleSignOut}
            className="text-xs sm:text-sm font-medium text-gray-400 hover:text-white px-2 py-1 transition"
          >
            Sign Out
          </button>
        </div>
      )}
    </header>
  );
};

export default Header;
