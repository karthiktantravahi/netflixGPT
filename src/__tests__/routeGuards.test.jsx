import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "../components/ProtectedRoute";
import PublicOnlyRoute from "../components/PublicOnlyRoute";
import * as AuthContextModule from "../context/AuthContext";

describe("Authentication Route Guards", () => {
  it("ProtectedRoute renders loading screen when auth is resolving", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      isAuthLoading: true,
    });

    render(
      <MemoryRouter initialEntries={["/protected"]}>
        <ProtectedRoute>
          <div>Secret Content</div>
        </ProtectedRoute>
      </MemoryRouter>
    );

    expect(screen.getByText(/Verifying session.../i)).toBeInTheDocument();
    expect(screen.queryByText(/Secret Content/i)).not.toBeInTheDocument();
  });

  it("ProtectedRoute redirects unauthenticated users to login", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      isAuthLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/protected"]}>
        <Routes>
          <Route path="/" element={<div>Public Login Page</div>} />
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div>Secret Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Public Login Page/i)).toBeInTheDocument();
    expect(screen.queryByText(/Secret Content/i)).not.toBeInTheDocument();
  });

  it("ProtectedRoute renders protected content for authenticated users", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { uid: "user-123", email: "test@netflix.com" },
      isAuthLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/protected"]}>
        <ProtectedRoute>
          <div>Secret Content</div>
        </ProtectedRoute>
      </MemoryRouter>
    );

    expect(screen.getByText(/Secret Content/i)).toBeInTheDocument();
  });

  it("PublicOnlyRoute redirects authenticated user to /browse", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { uid: "user-123", email: "test@netflix.com" },
      isAuthLoading: false,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/browse" element={<div>Browse Dashboard</div>} />
          <Route
            path="/"
            element={
              <PublicOnlyRoute>
                <div>Login Form</div>
              </PublicOnlyRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Browse Dashboard/i)).toBeInTheDocument();
    expect(screen.queryByText(/Login Form/i)).not.toBeInTheDocument();
  });
});
