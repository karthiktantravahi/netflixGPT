import React from "react";
import Browse from "./Browse";
import Login from "./Login";
import NotFound from "./NotFound";
import ErrorBoundary from "./ErrorBoundary";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

const Body = () => {
  const appRouter = createBrowserRouter([
    {
      path: "/",
      element: <Login />,
      errorElement: <NotFound />,
    },
    {
      path: "/browse",
      element: <Browse />,
      errorElement: <NotFound />,
    },
    {
      path: "*",
      element: <NotFound />,
    },
  ]);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-black text-white selection:bg-red-600 selection:text-white">
        <RouterProvider router={appRouter} />
      </div>
    </ErrorBoundary>
  );
};

export default Body;
