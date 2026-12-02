import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, act, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { AuthProvider, useAuth } from "../context/AuthContext";
import userReducer from "../utils/userSlice";
import userDataReducer, {
  setWatchlist,
  setFavorites,
  setPreferences,
} from "../utils/userDataSlice";
import gptReducer, {
  addGptMovieResult,
  setGptSearchView,
} from "../utils/gptSlice";
import moviesReducer, { setSelectedMovieId } from "../utils/moviesSlice";
import configReducer from "../utils/configslice";
import * as firestoreService from "../services/firestoreService";

let authStateCallback = null;
const mockSignOut = vi.fn(() => Promise.resolve());

vi.mock("firebase/auth", async () => {
  const actual = await vi.importActual("firebase/auth");
  return {
    ...actual,
    getAuth: vi.fn(() => ({ currentUser: null })),
    onAuthStateChanged: vi.fn((_auth, cb) => {
      authStateCallback = cb;
      return () => {};
    }),
    onIdTokenChanged: vi.fn(() => () => {}),
    signOut: (...args) => mockSignOut(...args),
  };
});

// Prevent real Firestore calls inside useSyncUserData during AuthContext isolation tests
vi.mock("../hooks/useSyncUserData", () => ({
  useSyncUserData: vi.fn(),
  default: vi.fn(),
}));

describe("AuthContext Session Security & Multi-Account Isolation", () => {
  beforeEach(() => {
    authStateCallback = null;
    vi.clearAllMocks();
    vi.spyOn(firestoreService, "createUserDocument").mockResolvedValue({});
  });

  function setupStoreAndAuth() {
    const store = configureStore({
      reducer: {
        user: userReducer,
        userData: userDataReducer,
        gpt: gptReducer,
        movies: moviesReducer,
        config: configReducer,
      },
    });

    let authApi;
    function Probe() {
      authApi = useAuth();
      return <div data-testid="auth-probe">{authApi.user?.uid || "guest"}</div>;
    }

    render(
      <Provider store={store}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </Provider>
    );

    return { store, getAuthApi: () => authApi };
  }

  it("completely isolates User A data when switching directly to User B without browser refresh", async () => {
    const { store } = setupStoreAndAuth();

    // 1. User A signs in
    await act(async () => {
      await authStateCallback({
        uid: "user-A",
        email: "userA@test.com",
        displayName: "User A",
        metadata: { creationTime: "2025-01-01" },
      });
    });

    // Populate User A's Redux state across all user-scoped slices
    act(() => {
      store.dispatch(
        setWatchlist({
          uid: "user-A",
          items: [{ id: 101, title: "User A Secret Movie" }],
        })
      );
      store.dispatch(
        setFavorites({
          uid: "user-A",
          items: [{ id: 202, title: "User A Favorite" }],
        })
      );
      store.dispatch(
        setPreferences({
          uid: "user-A",
          preferences: { favoriteGenres: ["Horror"] },
        })
      );
      store.dispatch(
        addGptMovieResult({
          movienames: ["User A AI Pick"],
          recommendations: [{ id: 303, title: "User A AI Pick" }],
          query: "User A private query",
        })
      );
      store.dispatch(setGptSearchView(true));
      store.dispatch(setSelectedMovieId(101));
    });

    expect(store.getState().userData.watchlist).toHaveLength(1);
    expect(store.getState().gpt.recommendations).toHaveLength(1);
    expect(store.getState().movies.selectedMovieId).toBe(101);

    // 2. Account switches to User B directly (no browser refresh)
    await act(async () => {
      await authStateCallback({
        uid: "user-B",
        email: "userB@test.com",
        displayName: "User B",
        metadata: { creationTime: "2026-01-01" },
      });
    });

    // Assert zero User A state leaked to User B
    const state = store.getState();
    expect(state.user.uid).toBe("user-B");
    expect(state.userData.ownerUid).toBe("user-B");
    expect(state.userData.watchlist).toEqual([]);
    expect(state.userData.favorites).toEqual([]);
    expect(state.userData.preferences.favoriteGenres).toEqual([]);
    expect(state.gpt.recommendations).toEqual([]);
    expect(state.gpt.activePrompt).toBe("");
    expect(state.gpt.showGptSearch).toBe(false);
    expect(state.movies.selectedMovieId).toBeNull();
  });

  it("clears all Redux user, AI, and modal states on signOutUser", async () => {
    const { store, getAuthApi } = setupStoreAndAuth();

    await act(async () => {
      await authStateCallback({
        uid: "user-A",
        email: "userA@test.com",
        displayName: "User A",
      });
    });

    act(() => {
      store.dispatch(setWatchlist([{ id: 1, title: "Movie 1" }]));
      store.dispatch(
        addGptMovieResult({
          movienames: ["AI 1"],
          recommendations: [{ id: 2, title: "AI 1" }],
          query: "thrillers",
        })
      );
      store.dispatch(setSelectedMovieId(1));
    });

    await act(async () => {
      await getAuthApi().signOutUser();
    });

    expect(mockSignOut).toHaveBeenCalled();
    expect(store.getState().user).toBeNull();
    expect(store.getState().userData.watchlist).toEqual([]);
    expect(store.getState().gpt.recommendations).toEqual([]);
    expect(store.getState().movies.selectedMovieId).toBeNull();
  });

  it("signs out and exposes sessionError when netflixgpt:session-expired fires", async () => {
    const { store, getAuthApi } = setupStoreAndAuth();

    await act(async () => {
      await authStateCallback({
        uid: "user-A",
        email: "userA@test.com",
      });
    });

    await act(async () => {
      window.dispatchEvent(new CustomEvent("netflixgpt:session-expired"));
    });

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalled();
      expect(store.getState().user).toBeNull();
      expect(getAuthApi().sessionError).toMatch(/session has expired/i);
    });
  });
});
