import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  subscribeToWatchlist,
  subscribeToFavorites,
} from "../services/firestoreService";
import {
  setWatchlist,
  setFavorites,
  clearUserDataState,
} from "../utils/userDataSlice";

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

    return () => {
      unsubWatchlist();
      unsubFavorites();
    };
  }, [user?.uid, dispatch]);
};

export default useSyncUserData;
