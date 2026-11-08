import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingScreen from "./LoadingScreen";

const PublicOnlyRoute = ({ children }) => {
  const { user, isAuthLoading } = useAuth();

  if (isAuthLoading) {
    return <LoadingScreen message="Checking authorization..." />;
  }

  if (user) {
    // If user is already authenticated, redirect them directly to browse
    return <Navigate to="/browse" replace />;
  }

  return children;
};

export default PublicOnlyRoute;
