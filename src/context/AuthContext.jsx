import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { onAuthStateChanged, onIdTokenChanged, signOut } from "firebase/auth";
import { auth } from "../utils/firebase";
import { useDispatch, useSelector } from "react-redux";
import { addUser, removeUser } from "../utils/userSlice";
import { clearUserDataState, setSyncError, setSyncOwner } from "../utils/userDataSlice";
import { clearAiSearch, setGptSearchView } from "../utils/gptSlice";
import { clearSelectedMovieId } from "../utils/moviesSlice";
import { USER_AVATAR } from "../utils/constants";
import { createUserDocument } from "../services/firestoreService";
import { useSyncUserData } from "../hooks/useSyncUserData";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const dispatch = useDispatch();
  const reduxUser = useSelector((state) => state.user);
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [sessionError, setSessionError] = useState(null);
  const previousUidRef = useRef(null);

  // Sync Firestore user collections & preferences once per authenticated session
  useSyncUserData();

  const clearSessionState = useCallback(() => {
    dispatch(clearUserDataState());
    dispatch(clearAiSearch());
    dispatch(setGptSearchView(false));
    dispatch(clearSelectedMovieId());
  }, [dispatch]);

  const signOutUser = useCallback(
    async ({ reason = null } = {}) => {
      try {
        await signOut(auth);
      } catch (error) {
        console.error("[AUTH] Error during sign-out:", error);
        throw error;
      } finally {
        previousUidRef.current = null;
        setCurrentUser(null);
        setSessionError(reason);
        dispatch(removeUser());
        clearSessionState();
      }
    },
    [dispatch, clearSessionState]
  );

  // Listen for expired session events triggered by unrecoverable 401 API responses
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleSessionExpired = () => {
      signOutUser({ reason: "Your session has expired. Please sign in again." }).catch(
        (err) => console.error("[AUTH] Failed to sign out expired session:", err)
      );
    };

    window.addEventListener("netflixgpt:session-expired", handleSessionExpired);
    return () => {
      window.removeEventListener("netflixgpt:session-expired", handleSessionExpired);
    };
  }, [signOutUser]);

  // Primary auth & account-switch isolation listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const nextUid = firebaseUser.uid;
        const prevUid = previousUidRef.current;

        // Guarantee complete data isolation when switching accounts without browser reload
        if (prevUid && prevUid !== nextUid) {
          clearSessionState();
        }
        previousUidRef.current = nextUid;
        setSessionError(null);

        const userData = {
          uid: nextUid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || "Netflix Explorer",
          photoURL: firebaseUser.photoURL || USER_AVATAR,
          createdAt: firebaseUser.metadata?.creationTime || null,
        };

        dispatch(setSyncOwner(nextUid));
        setCurrentUser(userData);
        dispatch(addUser(userData));

        try {
          await createUserDocument(firebaseUser, {
            displayName: userData.displayName,
            photoURL: userData.photoURL,
          });
        } catch (err) {
          console.error("[AUTH] Failed to sync user profile document:", err);
          dispatch(
            setSyncError(
              err?.message || "Failed to initialize your cloud profile."
            )
          );
        }
      } else {
        if (previousUidRef.current !== null) {
          clearSessionState();
        }
        previousUidRef.current = null;
        setCurrentUser(null);
        dispatch(removeUser());
      }
      setIsAuthLoading(false);
    });

    return () => unsubscribe();
  }, [dispatch, clearSessionState]);

  // Monitor ID token refreshes / revocations cleanly
  useEffect(() => {
    if (typeof onIdTokenChanged !== "function") return;
    let unsubscribeToken = () => {};
    try {
      unsubscribeToken = onIdTokenChanged(auth, async (firebaseUser) => {
        if (firebaseUser && previousUidRef.current === firebaseUser.uid) {
          try {
            await firebaseUser.getIdToken();
          } catch (err) {
            console.warn("[AUTH] ID token refresh failed:", err?.message);
            if (
              err?.code === "auth/user-token-expired" ||
              err?.code === "auth/user-disabled"
            ) {
              signOutUser({
                reason: "Your session has expired. Please sign in again.",
              }).catch(() => {});
            }
          }
        }
      });
    } catch {
      // Safe no-op if auth instance is a minimal test stub
    }

    return () => {
      if (typeof unsubscribeToken === "function") {
        unsubscribeToken();
      }
    };
  }, [signOutUser]);

  const value = {
    user: currentUser || reduxUser,
    isAuthLoading,
    sessionError,
    clearSessionError: () => setSessionError(null),
    signOutUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export default AuthContext;
