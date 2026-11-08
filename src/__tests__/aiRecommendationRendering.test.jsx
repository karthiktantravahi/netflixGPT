import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import AiRecommendationCard from "../components/AiRecommendationCard";
import GptMovieSuggestions from "../components/GptMovieSuggestions";
import moviesReducer from "../utils/moviesSlice";
import userDataReducer from "../utils/userDataSlice";
import userReducer from "../utils/userSlice";
import gptReducer from "../utils/gptSlice";
import { ToastProvider } from "../context/ToastContext";

describe("AI Recommendation UI Rendering", () => {
  const mockMovie = {
    id: 157336,
    title: "Interstellar",
    release_date: "2014-11-05",
    poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdrop_path: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    vote_average: 8.4,
    aiReason: "Mind-bending spacetime dilation with unforgettable emotional weight.",
    moodTags: ["Mind-Bending", "Sci-Fi", "Epic"],
    genre: "Science Fiction",
  };

  it("AiRecommendationCard renders title, AI reasoning, and mood tags", () => {
    const store = configureStore({
      reducer: {
        movies: moviesReducer,
        userData: userDataReducer,
        user: userReducer,
      },
      preloadedState: {
        movies: { selectedMovieId: null },
        userData: { watchlist: [], favorites: [] },
        user: { uid: "test-user-1" },
      },
    });

    render(
      <Provider store={store}>
        <ToastProvider>
          <AiRecommendationCard movie={mockMovie} />
        </ToastProvider>
      </Provider>
    );

    expect(screen.getByText("Interstellar")).toBeInTheDocument();
    expect(screen.getByText(/Mind-bending spacetime dilation/i)).toBeInTheDocument();
    expect(screen.getByText("#Mind-Bending")).toBeInTheDocument();
    expect(screen.getByText("Science Fiction")).toBeInTheDocument();
    expect(screen.getByText("8.4")).toBeInTheDocument();
  });

  it("AiRecommendationCard clicks dispatch selectedMovieId", () => {
    const store = configureStore({
      reducer: {
        movies: moviesReducer,
        userData: userDataReducer,
        user: userReducer,
      },
      preloadedState: {
        movies: { selectedMovieId: null },
        userData: { watchlist: [], favorites: [] },
        user: { uid: "test-user-1" },
      },
    });

    render(
      <Provider store={store}>
        <ToastProvider>
          <AiRecommendationCard movie={mockMovie} />
        </ToastProvider>
      </Provider>
    );

    const exploreBtn = screen.getByRole("button", { name: /Explore & Watch Trailer/i });
    fireEvent.click(exploreBtn);

    expect(store.getState().movies.selectedMovieId).toBe(157336);
  });

  it("GptMovieSuggestions renders skeletons when loading", () => {
    const store = configureStore({
      reducer: {
        gpt: gptReducer,
        movies: moviesReducer,
        userData: userDataReducer,
        user: userReducer,
      },
      preloadedState: {
        gpt: {
          isLoading: true,
          recommendations: [],
        },
      },
    });

    render(
      <Provider store={store}>
        <ToastProvider>
          <GptMovieSuggestions />
        </ToastProvider>
      </Provider>
    );

    expect(
      screen.getByText(/Gemini 2.0 is crafting your personalized cinema recommendations/i)
    ).toBeInTheDocument();
  });

  it("GptMovieSuggestions renders empty state when no recommendations exist", () => {
    const store = configureStore({
      reducer: {
        gpt: gptReducer,
        movies: moviesReducer,
        userData: userDataReducer,
        user: userReducer,
      },
      preloadedState: {
        gpt: {
          isLoading: false,
          recommendations: [],
        },
      },
    });

    render(
      <Provider store={store}>
        <ToastProvider>
          <GptMovieSuggestions />
        </ToastProvider>
      </Provider>
    );

    expect(screen.getByText(/Your Cinema Journey Awaits/i)).toBeInTheDocument();
  });
});
