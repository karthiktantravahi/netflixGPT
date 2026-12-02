import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import GptSearchBar from "../components/GptSearchBar";
import GptMovieSuggestions from "../components/GptMovieSuggestions";
import AiRecommendationCard from "../components/AiRecommendationCard";
import moviesReducer from "../utils/moviesSlice";
import userDataReducer from "../utils/userDataSlice";
import userReducer from "../utils/userSlice";
import gptReducer from "../utils/gptSlice";
import configReducer from "../utils/configslice";
import { ToastProvider } from "../context/ToastContext";
import { DEFAULT_USER_PREFERENCES } from "../utils/constants";
import * as aiService from "../services/aiService";
import * as firestoreService from "../services/firestoreService";

describe("Phase 4 Personalized AI Discovery & Refinement", () => {
  it("renders personalization toggle and Curate For My Taste button when preferences exist", async () => {
    vi.spyOn(firestoreService, "recordSearchHistory").mockResolvedValue();
    const aiSpy = vi.spyOn(aiService, "getAiMovieRecommendations").mockResolvedValue({
      movienames: ["Arrival"],
      recommendations: [
        {
          id: 329865,
          title: "Arrival",
          release_date: "2016-11-11",
          backdrop_path: "/arrival-backdrop.jpg",
          vote_average: 7.6,
          aiReason: "Linguistic sci-fi with profound emotional resonance.",
          matchExplanation: "Fits your favorite Sci-Fi genre and Mind-Bending mood.",
          moodTags: ["Mind-Bending"],
          genre: "Sci-Fi",
        },
      ],
      movieResults: [[{ id: 329865 }]],
      personalized: true,
    });

    const store = configureStore({
      reducer: {
        movies: moviesReducer,
        userData: userDataReducer,
        user: userReducer,
        gpt: gptReducer,
        config: configReducer,
      },
      preloadedState: {
        user: { uid: "u-1" },
        userData: {
          preferences: {
            ...DEFAULT_USER_PREFERENCES,
            favoriteGenres: ["Sci-Fi"],
            preferredMoods: ["Mind-Bending"],
          },
          favorites: [{ id: 157336, title: "Interstellar" }],
          watchHistory: [],
        },
      },
    });

    render(
      <Provider store={store}>
        <ToastProvider>
          <GptSearchBar />
          <GptMovieSuggestions />
        </ToastProvider>
      </Provider>
    );

    const tasteBtn = screen.getByRole("button", { name: /Curate For My Taste/i });
    expect(tasteBtn).toBeInTheDocument();

    fireEvent.click(tasteBtn);

    await waitFor(() => {
      expect(aiSpy).toHaveBeenCalled();
      expect(screen.getByRole("heading", { name: "Arrival" })).toBeInTheDocument();
      expect(
        screen.getByText(/Fits your favorite Sci-Fi genre and Mind-Bending mood/i)
      ).toBeInTheDocument();
      expect(screen.getByText(/Refine Results:/i)).toBeInTheDocument();
    });

    // Click refinement button
    fireEvent.click(screen.getByRole("button", { name: /More Plot Twists/i }));
    await waitFor(() => {
      expect(aiSpy).toHaveBeenCalledTimes(2);
    });
  });

  it("AiRecommendationCard displays matchExplanation when distinct from reason and supports keyboard activation", () => {
    const store = configureStore({
      reducer: {
        movies: moviesReducer,
        userData: userDataReducer,
        user: userReducer,
      },
      preloadedState: {
        movies: { selectedMovieId: null },
        userData: { watchlist: [], favorites: [] },
        user: { uid: "u-1" },
      },
    });

    const movie = {
      id: 42,
      title: "Ex Machina",
      aiReason: "Taut chamber thriller exploring AI consciousness.",
      matchExplanation: "Aligns with your Dark & Gritty Sci-Fi preferences.",
      moodTags: ["Tense", "Cerebral"],
      genre: "Sci-Fi",
      isVerified: true,
    };

    render(
      <Provider store={store}>
        <ToastProvider>
          <AiRecommendationCard movie={movie} />
        </ToastProvider>
      </Provider>
    );

    expect(
      screen.getByText(/Aligns with your Dark & Gritty Sci-Fi preferences/i)
    ).toBeInTheDocument();

    const card = screen.getByRole("button", { name: /Inspect Ex Machina/i });
    fireEvent.keyDown(card, { key: "Enter" });
    expect(store.getState().movies.selectedMovieId).toBe(42);
  });
});
