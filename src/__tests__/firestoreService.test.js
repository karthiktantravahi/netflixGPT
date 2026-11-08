import { describe, it, expect, vi } from "vitest";
import {
  addToWatchlist,
  removeFromWatchlist,
  addToFavorites,
  removeFromFavorites,
  createUserDocument,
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
        docs: [],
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
  };

  it("addToWatchlist saves sanitized movie with server timestamp", async () => {
    const result = await addToWatchlist(mockUid, mockMovie);
    expect(result.id).toBe(99);
    expect(result.title).toBe("Oppenheimer");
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
});
