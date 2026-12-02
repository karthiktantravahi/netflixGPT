import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  addToWatchlist,
  removeFromWatchlist,
  addToFavorites,
  removeFromFavorites,
  createUserDocument,
  updateUserPreferences,
  normalizePreferences,
  clearWatchHistory,
  clearSearchHistory,
  removeFromWatchHistory,
  recordWatchHistory,
  recordSearchHistory,
  subscribeToWatchlist,
  normalizeTimestamp,
  withFirestoreReadRetry,
} from "../services/firestoreService";
import * as firestoreModule from "firebase/firestore";

const mockBatchDelete = vi.fn();
const mockBatchCommit = vi.fn(() => Promise.resolve());

// Mock Firebase Firestore functions
vi.mock("firebase/firestore", () => {
  return {
    getFirestore: vi.fn(() => ({})),
    initializeFirestore: vi.fn(() => ({})),
    persistentLocalCache: vi.fn(() => ({})),
    persistentMultipleTabManager: vi.fn(() => ({})),
    connectFirestoreEmulator: vi.fn(),
    doc: vi.fn((db, ...pathSegments) => ({
      path: pathSegments.join("/"),
    })),
    setDoc: vi.fn(() => Promise.resolve()),
    getDoc: vi.fn(() =>
      Promise.resolve({
        exists: () => false,
        data: () => ({}),
      })
    ),
    deleteDoc: vi.fn(() => Promise.resolve()),
    collection: vi.fn((db, ...pathSegments) => ({
      path: pathSegments.join("/"),
    })),
    getDocs: vi.fn(() =>
      Promise.resolve({
        docs: [
          { ref: "mock-ref-1", data: () => ({}) },
          { ref: "mock-ref-2", data: () => ({}) },
        ],
      })
    ),
    query: vi.fn((col) => col),
    orderBy: vi.fn(),
    limit: vi.fn(),
    addDoc: vi.fn(() => Promise.resolve({ id: "mock-doc-id" })),
    writeBatch: vi.fn(() => ({
      delete: mockBatchDelete,
      commit: mockBatchCommit,
    })),
    serverTimestamp: vi.fn(() => "MOCK_TIMESTAMP"),
    onSnapshot: vi.fn((_q, optionsOrCallback, callbackOrError) => {
      const cb =
        typeof optionsOrCallback === "function"
          ? optionsOrCallback
          : callbackOrError;
      cb({
        docs: [],
        metadata: { fromCache: false, hasPendingWrites: false },
      });
      return () => {};
    }),
  };
});

describe("Firestore Service Functions", () => {
  const mockUid = "test-user-123";
  const mockMovie = {
    id: 99,
    title: "Oppenheimer",
    poster_path: "/oppen.jpg",
    vote_average: 8.9,
    genres: [
      { id: 18, name: "Drama" },
      { id: 36, name: "History" },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizeTimestamp handles Firestore Timestamp, raw object, Date, number, and null", () => {
    expect(normalizeTimestamp({ toMillis: () => 1700000000000 })).toBe(
      1700000000000
    );
    expect(normalizeTimestamp({ seconds: 1700, nanoseconds: 500000000 })).toBe(
      1700500
    );
    expect(normalizeTimestamp(new Date(123456789))).toBe(123456789);
    expect(normalizeTimestamp(987654)).toBe(987654);
    expect(normalizeTimestamp(null)).toBeNull();
  });

  it("withFirestoreReadRetry retries transient errors and fails fast on permission-denied", async () => {
    const transientOp = vi
      .fn()
      .mockRejectedValueOnce({ code: "unavailable", message: "Offline" })
      .mockResolvedValueOnce("ok");

    const res = await withFirestoreReadRetry(transientOp, {
      maxRetries: 2,
      baseDelayMs: 1,
    });
    expect(res).toBe("ok");
    expect(transientOp).toHaveBeenCalledTimes(2);

    const permOp = vi
      .fn()
      .mockRejectedValue({ code: "permission-denied", message: "Forbidden" });

    await expect(
      withFirestoreReadRetry(permOp, { maxRetries: 2, baseDelayMs: 1 })
    ).rejects.toMatchObject({ code: "permission-denied" });
    expect(permOp).toHaveBeenCalledTimes(1);
  });

  it("addToWatchlist saves sanitized movie and extracts genre_ids from genres array", async () => {
    const result = await addToWatchlist(mockUid, mockMovie);
    expect(result.id).toBe(99);
    expect(result.title).toBe("Oppenheimer");
    expect(result.genre_ids).toEqual([18, 36]);
    expect(typeof result.addedAt).toBe("number");
  });

  it("addToWatchlist throws if uid or movie is missing", async () => {
    await expect(addToWatchlist(null, mockMovie)).rejects.toThrow();
    await expect(addToWatchlist(mockUid, null)).rejects.toThrow();
  });

  it("removeFromWatchlist deletes doc and returns movieId", async () => {
    const deletedId = await removeFromWatchlist(mockUid, 99);
    expect(deletedId).toBe(99);
  });

  it("addToFavorites saves movie with favoritedAt timestamp", async () => {
    const result = await addToFavorites(mockUid, mockMovie);
    expect(result.id).toBe(99);
    expect(typeof result.favoritedAt).toBe("number");
  });

  it("removeFromFavorites deletes doc and returns movieId", async () => {
    const deletedId = await removeFromFavorites(mockUid, 99);
    expect(deletedId).toBe(99);
  });

  it("createUserDocument avoids redundant write when existing user profile matches", async () => {
    vi.mocked(firestoreModule.getDoc).mockResolvedValueOnce({
      exists: () => true,
      data: () => ({
        uid: "user-456",
        displayName: "Jane Doe",
        photoURL: "https://example.com/avatar.png",
      }),
    });

    await createUserDocument(
      { uid: "user-456", email: "jane@test.com" },
      { displayName: "Jane Doe", photoURL: "https://example.com/avatar.png" }
    );

    expect(firestoreModule.setDoc).not.toHaveBeenCalled();
  });

  it("normalizePreferences provides safe defaults for incomplete data", () => {
    const prefs = normalizePreferences({
      favoriteGenres: ["Sci-Fi"],
      lang: "telugu",
    });
    expect(prefs.favoriteGenres).toEqual(["Sci-Fi"]);
    expect(prefs.lang).toBe("telugu");
    expect(prefs.preferredDecade).toBe("all");
    expect(prefs.usePersonalization).toBe(true);
  });

  it("updateUserPreferences normalizes and saves preferences", async () => {
    const saved = await updateUserPreferences(mockUid, {
      favoriteGenres: ["Thriller"],
      preferredMoods: ["Dark & Gritty"],
    });
    expect(saved.favoriteGenres).toEqual(["Thriller"]);
    expect(saved.preferredMoods).toEqual(["Dark & Gritty"]);
    expect(typeof saved.updatedAt).toBe("number");
  });

  it("clearWatchHistory and clearSearchHistory perform atomic batch deletes", async () => {
    await clearWatchHistory(mockUid);
    expect(mockBatchDelete).toHaveBeenCalledTimes(2);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    await clearSearchHistory(mockUid);
    expect(mockBatchDelete).toHaveBeenCalledTimes(2);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("removeFromWatchHistory deletes single doc cleanly", async () => {
    const removed = await removeFromWatchHistory(mockUid, 99);
    expect(removed).toBe(99);
  });

  it("recordWatchHistory and recordSearchHistory propagate errors instead of silently swallowing", async () => {
    vi.mocked(firestoreModule.setDoc).mockRejectedValueOnce(
      new Error("permission-denied")
    );
    await expect(
      recordWatchHistory(mockUid, { id: 505, title: "Tenet" })
    ).rejects.toThrow("permission-denied");

    vi.mocked(firestoreModule.addDoc).mockRejectedValueOnce(
      new Error("network-failed")
    );
    await expect(
      recordSearchHistory(mockUid, "mind bending", ["Inception"])
    ).rejects.toThrow("network-failed");
  });

  it("subscribeToWatchlist calls onError on listener failure without wiping callback data", () => {
    const onData = vi.fn();
    const onError = vi.fn();

    vi.mocked(firestoreModule.onSnapshot).mockImplementationOnce(
      (_q, _opts, _onNext, onErr) => {
        onErr(new Error("Missing permissions"));
        return () => {};
      }
    );

    subscribeToWatchlist(mockUid, onData, onError);

    expect(onData).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
  });
});
