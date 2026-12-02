import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  subscribeToWatchlist,
  subscribeToFavorites,
  subscribeToUserProfile,
  subscribeToWatchHistory,
  subscribeToSearchHistory,
} from "../services/firestoreService";
import {
  setWatchlist,
  setFavorites,
  setPreferences,
  setProfileMeta,
  setWatchHistory,
  setSearchHistory,
  clearUserDataState,
} from "../utils/userDataSlice";
import { changeLanguage } from "../utils/configslice";

export const useSyncUserData = () => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user);

  useEffect(() => {
    if (!user?.uid) {
      dispatch(clearUserDataState());
      return;
    }

    const unsubWatchlist = subscribeToWatchlist(user.uid, (list) => {
      dispatch(setWatchlist(list));
    });

    const unsubFavorites = subscribeToFavorites(user.uid, (list) => {
      dispatch(setFavorites(list));
    });

    const unsubProfile = subscribeToUserProfile(user.uid, (profile) => {
      if (profile?.preferences) {
        dispatch(setPreferences(profile.preferences));
        if (profile.preferences.lang) {
          dispatch(changeLanguage(profile.preferences.lang));
        }
      }
      if (profile?.createdAt) {
        const createdMillis =
          typeof profile.createdAt?.toMillis === "function"
            ? profile.createdAt.toMillis()
            : profile.createdAt;
        dispatch(setProfileMeta({ createdAt: createdMillis }));
      }
    });

    const unsubHistory = subscribeToWatchHistory(user.uid, (history) => {
      dispatch(setWatchHistory(history));
    });

    const unsubSearches = subscribeToSearchHistory(user.uid, (searches) => {
      dispatch(setSearchHistory(searches));
    });

    return () => {
      unsubWatchlist();
      unsubFavorites();
      unsubProfile();
      unsubHistory();
      unsubSearches();
    };
  }, [user?.uid, dispatch]);
};

export default useSyncUserData;
