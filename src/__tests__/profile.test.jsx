import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import Profile from "../components/Profile";
import moviesReducer from "../utils/moviesSlice";
import userDataReducer from "../utils/userDataSlice";
import userReducer from "../utils/userSlice";
import gptReducer from "../utils/gptSlice";
import configReducer from "../utils/configslice";
import { ToastProvider } from "../context/ToastContext";
import { DEFAULT_USER_PREFERENCES } from "../utils/constants";
import * as AuthContextModule from "../context/AuthContext";
import * as firestoreService from "../services/firestoreService";

function renderProfile(preloadedUserData) {
  const store = configureStore({
    reducer: {
      movies: moviesReducer,
      userData: userDataReducer,
      user: userReducer,
      gpt: gptReducer,
      config: configReducer,
    },
    preloadedState: {
      user: {
        uid: "u-1",
        email: "alex@netflixgpt.dev",
        displayName: "Alex Mercer",
      },
      userData: {
        watchlist: [],
        favorites: [],
        watchHistory: [],
        searchHistory: [],
        preferences: { ...DEFAULT_USER_PREFERENCES },
        isWatchlistLoaded: true,
        isFavoritesLoaded: true,
        isHistoryLoaded: true,
        isPreferencesLoaded: true,
        ...preloadedUserData,
      },
    },
  });

  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter>
          <ToastProvider>
            <Profile />
          </ToastProvider>
        </MemoryRouter>
      </Provider>
    ),
  };
}

describe("Profile Page", () => {
  beforeEach(() => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: {
        uid: "u-1",
        email: "alex@netflixgpt.dev",
        displayName: "Alex Mercer",
      },
      isAuthLoading: false,
      signOutUser: vi.fn(),
    });
  });

  it("displays user profile details, stats, and empty states", () => {
    renderProfile({});

    expect(screen.getByText("Alex Mercer")).toBeInTheDocument();
    expect(screen.getByText("alex@netflixgpt.dev")).toBeInTheDocument();
    expect(screen.getByText(/You haven't added any favorites yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No recent watch history yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No search history yet/i)).toBeInTheDocument();
  });

  it("toggles and persists discovery preferences", async () => {
    const savePrefsSpy = vi
      .spyOn(firestoreService, "updateUserPreferences")
      .mockResolvedValue({
        ...DEFAULT_USER_PREFERENCES,
        favoriteGenres: ["Sci-Fi"],
        preferredDecade: "2010s",
      });

    const { store } = renderProfile({});

    fireEvent.click(screen.getByRole("button", { name: /^Sci-Fi$/i }));
    fireEvent.change(screen.getByLabelText(/Preferred Era/i), {
      target: { value: "2010s" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Save Preferences/i }));

    await waitFor(() => {
      expect(savePrefsSpy).toHaveBeenCalled();
      expect(store.getState().userData.preferences.favoriteGenres).toEqual(["Sci-Fi"]);
    });
  });

  it("clears viewing history and AI search history", async () => {
    const clearWatchSpy = vi
      .spyOn(firestoreService, "clearWatchHistory")
      .mockResolvedValue();
    const clearSearchSpy = vi
      .spyOn(firestoreService, "clearSearchHistory")
      .mockResolvedValue();

    const { store } = renderProfile({
      watchHistory: [{ id: 101, title: "Arrival", poster_path: "/arr.jpg" }],
      searchHistory: [
        { id: "s1", query: "Mind-bending sci-fi", recommendedTitles: ["Arrival"] },
      ],
    });

    expect(screen.getByText("Arrival")).toBeInTheDocument();
    expect(screen.getByText(/Mind-bending sci-fi/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Clear History/i }));
    await waitFor(() => {
      expect(clearWatchSpy).toHaveBeenCalledWith("u-1");
      expect(store.getState().userData.watchHistory).toEqual([]);
    });

    fireEvent.click(screen.getByRole("button", { name: /^Clear$/i }));
    await waitFor(() => {
      expect(clearSearchSpy).toHaveBeenCalledWith("u-1");
      expect(store.getState().userData.searchHistory).toEqual([]);
    });
  });
});
