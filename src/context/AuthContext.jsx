import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../utils/firebase";
import { useDispatch, useSelector } from "react-redux";
import { addUser, removeUser } from "../utils/userSlice";
import { USER_AVATAR } from "../utils/constants";
import { createUserDocument } from "../services/firestoreService";
import { useSyncUserData } from "../hooks/useSyncUserData";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const dispatch = useDispatch();
  const reduxUser = useSelector((state) => state.user);
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Sync Firestore user collections & preferences once per authenticated session
  useSyncUserData();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userData = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || "Netflix Explorer",
          photoURL: firebaseUser.photoURL || USER_AVATAR,
          createdAt: firebaseUser.metadata?.creationTime || null,
        };

        setCurrentUser(userData);
        dispatch(addUser(userData));

        // Create or update Firestore profile document asynchronously
        try {
          await createUserDocument(firebaseUser, {
            displayName: userData.displayName,
            photoURL: userData.photoURL,
          });
        } catch (err) {
          console.warn("[AUTH] Failed to sync user profile document:", err.message);
        }
      } else {
        setCurrentUser(null);
        dispatch(removeUser());
      }
      setIsAuthLoading(false);
    });

    return () => unsubscribe();
  }, [dispatch]);

  const signOutUser = async () => {
    try {
      await signOut(auth);
      dispatch(removeUser());
      setCurrentUser(null);
    } catch (error) {
      console.error("[AUTH] Error during sign-out:", error);
      throw error;
    }
  };

  const value = {
    user: currentUser || reduxUser,
    isAuthLoading,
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
