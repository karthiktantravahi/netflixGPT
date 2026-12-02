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
  setSyncOwner,
  setWatchlist,
  setFavorites,
  setPreferences,
  setProfileMeta,
  setWatchHistory,
  setSearchHistory,
  setOnlineStatus,
  setSyncError,
  clearUserDataState,
} from "../utils/userDataSlice";
import { changeLanguage } from "../utils/configslice";

export const useSyncUserData = () => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user);
  const syncRetryTrigger = useSelector(
    (state) => state.userData?.syncRetryTrigger || 0
  );
  const uid = user?.uid || null;

  // Listen to browser connectivity changes for offline/reconcile awareness
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => dispatch(setOnlineStatus(true));
    const handleOffline = () => dispatch(setOnlineStatus(false));

    dispatch(setOnlineStatus(navigator.onLine));
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [dispatch]);

  // Real-time Firestore synchronization scoped strictly to active uid
  useEffect(() => {
    if (!uid) {
      dispatch(clearUserDataState());
      return;
    }

    let isActive = true;
    dispatch(setSyncOwner(uid));

    const handleListenerError = (source) => (error) => {
      if (!isActive) return;
      const message = error?.message || `Failed to sync ${source}.`;
      dispatch(setSyncError(`${source}: ${message}`));
    };

    const unsubWatchlist = subscribeToWatchlist(
      uid,
      (items, meta) => {
        if (!isActive) return;
        dispatch(setWatchlist({ items, uid, meta }));
      },
      handleListenerError("Watchlist")
    );

    const unsubFavorites = subscribeToFavorites(
      uid,
      (items, meta) => {
        if (!isActive) return;
        dispatch(setFavorites({ items, uid, meta }));
      },
      handleListenerError("Favorites")
    );

    const unsubProfile = subscribeToUserProfile(
      uid,
      (profile, meta) => {
        if (!isActive) return;
        if (profile?.preferences) {
          dispatch(
            setPreferences({
              preferences: profile.preferences,
              uid,
              meta,
              updatedAt: profile.updatedAt || 0,
            })
          );
          if (profile.preferences.lang) {
            dispatch(changeLanguage(profile.preferences.lang));
          }
        }
        if (profile?.createdAt) {
          dispatch(setProfileMeta({ uid, createdAt: profile.createdAt }));
        }
      },
      handleListenerError("Profile")
    );

    const unsubHistory = subscribeToWatchHistory(
      uid,
      (items, meta) => {
        if (!isActive) return;
        dispatch(setWatchHistory({ items, uid, meta }));
      },
      20,
      handleListenerError("Viewing History")
    );

    const unsubSearches = subscribeToSearchHistory(
      uid,
      (items, meta) => {
        if (!isActive) return;
        dispatch(setSearchHistory({ items, uid, meta }));
      },
      15,
      handleListenerError("Search History")
    );

    return () => {
      isActive = false;
      unsubWatchlist();
      unsubFavorites();
      unsubProfile();
      unsubHistory();
      unsubSearches();
    };
  }, [uid, syncRetryTrigger, dispatch]);
};

export default useSyncUserData;
