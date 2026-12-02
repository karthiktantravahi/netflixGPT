import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { LOGO, SUPPORTED_LANGUAGES, USER_AVATAR } from "../utils/constants";
import { setGptSearchView, toggleGptSearchView } from "../utils/gptSlice";
import { changeLanguage } from "../utils/configslice";
import { useAuth } from "../context/AuthContext";
import { Sparkles, Bookmark, Home } from "lucide-react";

const Header = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOutUser } = useAuth();
  const showGptSearch = useSelector((store) => store.gpt?.showGptSearch);
  const currentLang = useSelector((store) => store.config?.lang) || "en";

  const handleSignOut = async () => {
    try {
      await signOutUser();
      navigate("/");
    } catch (err) {
      console.error("[AUTH] Sign out error:", err);
    }
  };

  const handleHomeClick = () => {
    if (showGptSearch) {
      dispatch(setGptSearchView(false));
    }
  };

  const handleGptSearchClick = () => {
    if (location.pathname !== "/browse") {
      navigate("/browse");
      dispatch(setGptSearchView(true));
    } else {
      dispatch(toggleGptSearchView());
    }
  };

  const handleLanguageChange = (e) => {
    dispatch(changeLanguage(e.target.value));
  };

  return (
    <header className="absolute top-0 left-0 w-full px-4 sm:px-8 md:px-12 py-3 bg-gradient-to-b from-black/95 via-black/50 to-transparent z-40 flex flex-col md:flex-row justify-between items-center gap-3">
      <div className="flex items-center justify-between w-full md:w-auto gap-4 sm:gap-6">
        <Link to={user ? "/browse" : "/"} onClick={handleHomeClick}>
          <img
            className="w-28 sm:w-40 cursor-pointer object-contain"
            src={LOGO}
            alt="Netflix Logo"
          />
        </Link>

        {user && (
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium text-gray-300"
          >
            <Link
              to="/browse"
              onClick={handleHomeClick}
              className={`hover:text-white transition flex items-center gap-1.5 py-1 ${
                location.pathname === "/browse" && !showGptSearch
                  ? "text-white font-bold border-b-2 border-red-600"
                  : ""
              }`}
            >
              <Home className="w-4 h-4 hidden sm:inline" />
              <span>Home</span>
            </Link>

            <Link
              to="/my-list"
              className={`hover:text-white transition flex items-center gap-1.5 py-1 ${
                location.pathname === "/my-list"
                  ? "text-white font-bold border-b-2 border-red-600"
                  : ""
              }`}
            >
              <Bookmark className="w-4 h-4 hidden sm:inline" />
              <span>My List</span>
            </Link>
          </nav>
        )}
      </div>

      {user && (
        <div className="flex items-center justify-end w-full md:w-auto gap-2 sm:gap-3 flex-wrap">
          {showGptSearch && (
            <select
              aria-label="Select AI discovery language"
              value={currentLang}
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
            type="button"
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
            aria-label="User Profile"
            className={`flex items-center gap-2 hover:opacity-85 transition group p-0.5 rounded-md ${
              location.pathname === "/profile"
                ? "ring-2 ring-red-600"
                : ""
            }`}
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
            type="button"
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
