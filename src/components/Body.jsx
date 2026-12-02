import React, { Suspense, lazy } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import ErrorBoundary from "./ErrorBoundary";
import LoadingScreen from "./LoadingScreen";
import ProtectedRoute from "./ProtectedRoute";
import PublicOnlyRoute from "./PublicOnlyRoute";
import NotFound from "./NotFound";
import SyncStatusBanner from "./SyncStatusBanner";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";

// Lazy load route components for performance & chunk optimization
const Login = lazy(() => import("./Login"));
const Browse = lazy(() => import("./Browse"));
const MyList = lazy(() => import("./MyList"));
const Profile = lazy(() => import("./Profile"));

const Body = () => {
  const appRouter = createBrowserRouter([
    {
      path: "/",
      element: (
        <PublicOnlyRoute>
          <Login />
        </PublicOnlyRoute>
      ),
      errorElement: <NotFound />,
    },
    {
      path: "/browse",
      element: (
        <ProtectedRoute>
          <Browse />
        </ProtectedRoute>
      ),
      errorElement: <NotFound />,
    },
    {
      path: "/my-list",
      element: (
        <ProtectedRoute>
          <MyList />
        </ProtectedRoute>
      ),
      errorElement: <NotFound />,
    },
    {
      path: "/profile",
      element: (
        <ProtectedRoute>
          <Profile />
        </ProtectedRoute>
      ),
      errorElement: <NotFound />,
    },
    {
      path: "*",
      element: <NotFound />,
    },
  ]);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <div className="min-h-screen bg-neutral-950 text-white selection:bg-red-600 selection:text-white antialiased">
            <Suspense fallback={<LoadingScreen />}>
              <RouterProvider router={appRouter} />
            </Suspense>
            <SyncStatusBanner />
          </div>
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default Body;
