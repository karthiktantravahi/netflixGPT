import React, { useEffect } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../utils/firebase";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { addUser, removeUser } from "../utils/userSlice";
import { LOGO, SUPPORTED_LANGUAGES, USER_AVATAR } from "../utils/constants";
import { toggleGptSearchView } from "../utils/gptSlice";
import { changeLanguage } from "../utils/configslice";

const Header = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((store) => store.user);
  const showGptSearch = useSelector((store) => store.gpt.showGptSearch);

  const handleSignOut = () => {
    signOut(auth).catch((error) => {
      console.error("[AUTH] Error signing out:", error);
    });
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        const { uid, email, displayName, photoURL } = currentUser;
        dispatch(
          addUser({
            uid,
            email,
            displayName,
            photoURL: photoURL || USER_AVATAR,
          })
        );
        if (location.pathname === "/") {
          navigate("/browse");
        }
      } else {
        dispatch(removeUser());
        if (location.pathname !== "/") {
          navigate("/");
        }
      }
    });
    return () => unsubscribe();
  }, [dispatch, navigate, location.pathname]);

  const handleGptSearchClick = () => {
    dispatch(toggleGptSearchView());
  };

  const handleLanguageChange = (e) => {
    dispatch(changeLanguage(e.target.value));
  };

  return (
    <div className="absolute w-full px-6 md:px-12 py-3 bg-gradient-to-b from-black/90 via-black/40 to-transparent z-30 flex flex-col md:flex-row justify-between items-center">
      <img className="w-36 md:w-44 cursor-pointer" src={LOGO} alt="Netflix Logo" />
      {user && (
        <div className="flex items-center gap-3 p-2">
          {showGptSearch && (
            <select
              className="p-2 bg-gray-800 text-white border border-gray-600 rounded-md text-sm focus:outline-none"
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
            className="px-4 py-2 rounded-md text-white text-sm font-medium bg-purple-700 hover:bg-purple-800 transition shadow-md"
            onClick={handleGptSearchClick}
          >
            {!showGptSearch ? "✨ AI Movie Search" : "🏠 Homepage"}
          </button>
          <img
            className="hidden md:block w-8 h-8 rounded"
            alt="User Avatar"
            src={user?.photoURL || USER_AVATAR}
            onError={(e) => {
              e.currentTarget.src = USER_AVATAR;
            }}
          />
          <button
            onClick={handleSignOut}
            className="font-semibold text-sm text-gray-200 hover:text-white px-2 py-1 transition"
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
};

export default Header;
