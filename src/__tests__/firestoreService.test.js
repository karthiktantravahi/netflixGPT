import { describe, it, expect, vi } from "vitest";
import {
  addToWatchlist,
  removeFromWatchlist,
  addToFavorites,
  removeFromFavorites,
  createUserDocument,
  updateUserPreferences,
  normalizePreferences,
  clearWatchHistory,
  removeFromWatchHistory,
} from "../services/firestoreService";

// Mock Firebase Firestore functions
vi.mock("firebase/firestore", () => {
  return {
    getFirestore: vi.fn(() => ({})),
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
        docs: [{ ref: "mock-ref-1" }, { ref: "mock-ref-2" }],
      })
    ),
    query: vi.fn((col) => col),
    orderBy: vi.fn(),
    limit: vi.fn(),
    addDoc: vi.fn(() => Promise.resolve({ id: "mock-doc-id" })),
    serverTimestamp: vi.fn(() => "MOCK_TIMESTAMP"),
    onSnapshot: vi.fn((q, callback) => {
      callback({ docs: [] });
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

  it("addToWatchlist saves sanitized movie and extracts genre_ids from genres array", async () => {
    const result = await addToWatchlist(mockUid, mockMovie);
    expect(result.id).toBe(99);
    expect(result.title).toBe("Oppenheimer");
    expect(result.genre_ids).toEqual([18, 36]);
    expect(result.addedAt).toBe("MOCK_TIMESTAMP");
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
    expect(result.favoritedAt).toBe("MOCK_TIMESTAMP");
  });

  it("removeFromFavorites deletes doc and returns movieId", async () => {
    const deletedId = await removeFromFavorites(mockUid, 99);
    expect(deletedId).toBe(99);
  });

  it("createUserDocument safely handles user with uid", async () => {
    const userRef = await createUserDocument({
      uid: "user-456",
      displayName: "Jane Doe",
      email: "jane@test.com",
    });
    expect(userRef).toBeDefined();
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
  });

  it("updateUserPreferences throws when uid is missing", async () => {
    await expect(updateUserPreferences(null, {})).rejects.toThrow();
  });

  it("removeFromWatchHistory and clearWatchHistory execute cleanly", async () => {
    const removed = await removeFromWatchHistory(mockUid, 99);
    expect(removed).toBe(99);
    await expect(clearWatchHistory(mockUid)).resolves.toBeUndefined();
    await expect(clearWatchHistory(null)).rejects.toThrow();
  });
});
