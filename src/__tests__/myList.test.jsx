import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import MyList from "../components/MyList";
import moviesReducer from "../utils/moviesSlice";
import userDataReducer from "../utils/userDataSlice";
import userReducer from "../utils/userSlice";
import gptReducer from "../utils/gptSlice";
import configReducer from "../utils/configslice";
import { ToastProvider } from "../context/ToastContext";
import * as AuthContextModule from "../context/AuthContext";
import * as firestoreService from "../services/firestoreService";

function renderMyList(preloadedUserData) {
  const store = configureStore({
    reducer: {
      movies: moviesReducer,
      userData: userDataReducer,
      user: userReducer,
      gpt: gptReducer,
      config: configReducer,
    },
    preloadedState: {
      user: { uid: "u-1", email: "user@test.com" },
      userData: {
        watchlist: [],
        favorites: [],
        watchHistory: [],
        searchHistory: [],
        isWatchlistLoaded: true,
        isFavoritesLoaded: true,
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
            <MyList />
          </ToastProvider>
        </MemoryRouter>
      </Provider>
    ),
  };
}

describe("MyList Page", () => {
  beforeEach(() => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { uid: "u-1", email: "user@test.com" },
      isAuthLoading: false,
      signOutUser: vi.fn(),
    });
  });

  it("renders loading skeletons when watchlist is not yet loaded", () => {
    renderMyList({ isWatchlistLoaded: false, watchlist: [] });
    expect(screen.getByLabelText(/Loading saved movies/i)).toBeInTheDocument();
  });

  it("renders empty state when watchlist is empty", () => {
    renderMyList({ isWatchlistLoaded: true, watchlist: [] });
    expect(screen.getByText(/Your List is Empty/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Explore Movies/i })).toBeInTheDocument();
  });

  it("filters saved movies by search text and genre, and shows filtered empty state with reset", () => {
    const sampleMovies = [
      {
        id: 1,
        title: "Interstellar",
        poster_path: "/inter.jpg",
        vote_average: 8.6,
        release_date: "2014-11-05",
        genre_ids: [878, 18],
      },
      {
        id: 2,
        title: "The Dark Knight",
        poster_path: "/tdk.jpg",
        vote_average: 9.0,
        release_date: "2008-07-16",
        genre_ids: [28, 80],
      },
    ];

    renderMyList({ isWatchlistLoaded: true, watchlist: sampleMovies });

    expect(screen.getByText("Interstellar")).toBeInTheDocument();
    expect(screen.getByText("The Dark Knight")).toBeInTheDocument();

    // Filter by genre (Sci-Fi = 878)
    const genreSelect = screen.getByLabelText(/Filter saved movies by genre/i);
    fireEvent.change(genreSelect, { target: { value: "878" } });

    expect(screen.getByText("Interstellar")).toBeInTheDocument();
    expect(screen.queryByText("The Dark Knight")).not.toBeInTheDocument();

    // Filter by non-matching text
    const searchInput = screen.getByLabelText(/Filter saved movies by title/i);
    fireEvent.change(searchInput, { target: { value: "NonExistentTitle" } });

    expect(screen.getByText(/No Matching Movies/i)).toBeInTheDocument();

    // Reset filters
    fireEvent.click(screen.getByRole("button", { name: /Reset Filters/i }));
    expect(screen.getByText("Interstellar")).toBeInTheDocument();
    expect(screen.getByText("The Dark Knight")).toBeInTheDocument();
  });

  it("removes a movie from watchlist when remove button is clicked", async () => {
    const removeSpy = vi
      .spyOn(firestoreService, "removeFromWatchlist")
      .mockResolvedValue(1);

    const { store } = renderMyList({
      isWatchlistLoaded: true,
      watchlist: [{ id: 1, title: "Interstellar", poster_path: "/inter.jpg", vote_average: 8.6 }],
    });

    const removeBtn = screen.getByRole("button", {
      name: /Remove Interstellar from My List/i,
    });
    fireEvent.click(removeBtn);

    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith("u-1", 1);
      expect(store.getState().userData.watchlist).toHaveLength(0);
    });
  });
});
