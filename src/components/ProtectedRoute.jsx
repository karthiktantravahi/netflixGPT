import React, { Suspense, lazy } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingScreen from "./LoadingScreen";

const UserDataSynchronizer = lazy(() => import("./UserDataSynchronizer"));

const ProtectedRoute = ({ children }) => {
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();

  if (isAuthLoading) {
    return <LoadingScreen message="Verifying session..." />;
  }

  if (!user) {
    // Redirect unauthenticated user to login, preserving intended location
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  return (
    <>
      <Suspense fallback={null}>
        <UserDataSynchronizer />
      </Suspense>
      {children}
    </>
  );
};

export default ProtectedRoute;
