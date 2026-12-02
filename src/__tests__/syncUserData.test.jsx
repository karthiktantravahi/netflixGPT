import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import userReducer from "../utils/userSlice";
import userDataReducer from "../utils/userDataSlice";
import configReducer from "../utils/configslice";
import { useSyncUserData } from "../hooks/useSyncUserData";
import SyncStatusBanner from "../components/SyncStatusBanner";
import * as firestoreService from "../services/firestoreService";

describe("Cross-Session Synchronization, Offline Handling & Error Recovery", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function renderSyncHarness(initialUser = { uid: "user-1" }) {
    const store = configureStore({
      reducer: {
        user: userReducer,
        userData: userDataReducer,
        config: configReducer,
      },
      preloadedState: {
        user: initialUser,
      },
    });

    function SyncHarness() {
      useSyncUserData();
      return <SyncStatusBanner />;
    }

    const utils = render(
      <Provider store={store}>
        <SyncHarness />
      </Provider>
    );

    return { store, ...utils };
  }

  it("preserves cached watchlist data when a listener emits an error and surfaces Retry UI", () => {
    let watchlistOnData;
    let watchlistOnError;

    vi.spyOn(firestoreService, "subscribeToWatchlist").mockImplementation(
      (_uid, onData, onError) => {
        watchlistOnData = onData;
        watchlistOnError = onError;
        return () => {};
      }
    );
    vi.spyOn(firestoreService, "subscribeToFavorites").mockReturnValue(() => {});
    vi.spyOn(firestoreService, "subscribeToUserProfile").mockReturnValue(() => {});
    vi.spyOn(firestoreService, "subscribeToWatchHistory").mockReturnValue(() => {});
    vi.spyOn(firestoreService, "subscribeToSearchHistory").mockReturnValue(() => {});

    const { store } = renderSyncHarness();

    // Deliver initial server-confirmed snapshot
    act(() => {
      watchlistOnData([{ id: 10, title: "Interstellar" }], {
        fromCache: false,
        hasPendingWrites: false,
      });
    });

    expect(store.getState().userData.watchlist).toHaveLength(1);
    expect(store.getState().userData.syncStatus).toBe("synced");

    // Simulate listener failure -> data must NOT be wiped to []
    act(() => {
      watchlistOnError(new Error("Temporary Firestore outage"));
    });

    expect(store.getState().userData.watchlist).toHaveLength(1);
    expect(store.getState().userData.syncStatus).toBe("error");
    expect(screen.getByText(/Temporary Firestore outage/i)).toBeInTheDocument();

    // Clicking Retry increments syncRetryTrigger and re-subscribes
    const subscribeCallsBefore =
      firestoreService.subscribeToWatchlist.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /Retry cloud sync/i }));

    expect(
      firestoreService.subscribeToWatchlist.mock.calls.length
    ).toBeGreaterThan(subscribeCallsBefore);
  });

  it("displays offline banner and reconciles pending writes when online event fires", () => {
    let watchlistOnData;
    vi.spyOn(firestoreService, "subscribeToWatchlist").mockImplementation(
      (_uid, onData) => {
        watchlistOnData = onData;
        return () => {};
      }
    );
    vi.spyOn(firestoreService, "subscribeToFavorites").mockReturnValue(() => {});
    vi.spyOn(firestoreService, "subscribeToUserProfile").mockReturnValue(() => {});
    vi.spyOn(firestoreService, "subscribeToWatchHistory").mockReturnValue(() => {});
    vi.spyOn(firestoreService, "subscribeToSearchHistory").mockReturnValue(() => {});

    const { store } = renderSyncHarness();

    act(() => {
      window.dispatchEvent(new Event("offline"));
      watchlistOnData([{ id: 77, title: "Arrival" }], {
        fromCache: true,
        hasPendingWrites: true,
      });
    });

    expect(screen.getByText(/You are offline/i)).toBeInTheDocument();
    expect(screen.getByText(/Pending changes are saved locally/i)).toBeInTheDocument();
    expect(store.getState().userData.hasPendingWrites).toBe(true);

    // Come back online -> shows reconciling until server confirms
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByText(/Reconciling pending changes/i)).toBeInTheDocument();

    // Server confirmation arrives -> banner clears
    act(() => {
      watchlistOnData([{ id: 77, title: "Arrival" }], {
        fromCache: false,
        hasPendingWrites: false,
      });
    });

    expect(store.getState().userData.syncStatus).toBe("synced");
    expect(store.getState().userData.hasPendingWrites).toBe(false);
    expect(
      screen.queryByText(/Reconciling pending changes/i)
    ).not.toBeInTheDocument();
  });
});
