import { describe, it, expect } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import MovieDetailsModal from "../components/MovieDetailsModal";
import moviesReducer from "../utils/moviesSlice";
import userDataReducer from "../utils/userDataSlice";
import userReducer from "../utils/userSlice";
import { ToastProvider } from "../context/ToastContext";

describe("MovieDetailsModal", () => {
  it("renders nothing when no movie is selected", () => {
    const store = configureStore({
      reducer: {
        movies: moviesReducer,
        userData: userDataReducer,
        user: userReducer,
      },
      preloadedState: {
        movies: { selectedMovieId: null },
        userData: { watchlist: [], favorites: [] },
        user: null,
      },
    });

    render(
      <Provider store={store}>
        <ToastProvider>
          <MovieDetailsModal />
        </ToastProvider>
      </Provider>
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders modal dialog container when selectedMovieId is set", () => {
    const store = configureStore({
      reducer: {
        movies: moviesReducer,
        userData: userDataReducer,
        user: userReducer,
      },
      preloadedState: {
        movies: { selectedMovieId: 101 },
        userData: { watchlist: [], favorites: [] },
        user: { uid: "test-user" },
      },
    });

    render(
      <Provider store={store}>
        <ToastProvider>
          <MovieDetailsModal />
        </ToastProvider>
      </Provider>
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
  });
});
