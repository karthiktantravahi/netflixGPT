import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Firestore Security Rules Static Verification (firestore.rules)", () => {
  const rulesPath = path.resolve(process.cwd(), "firestore.rules");
  const rulesContent = fs.readFileSync(rulesPath, "utf8");

  it("enforces authenticated owner-only access and default deny", () => {
    expect(rulesContent).toContain("rules_version = '2';");
    expect(rulesContent).toContain("request.auth != null");
    expect(rulesContent).toContain("request.auth.uid == userId");
    expect(rulesContent).toMatch(/match \/\{document=\*\*\}[\s\S]*allow read, write: if false;/);
  });

  it("protects users/{userId} with field allowlists, uid binding, and immutable createdAt", () => {
    expect(rulesContent).toContain("match /users/{userId}");
    expect(rulesContent).toContain("allow create: if isOwner(userId) && isValidUserCreate(userId);");
    expect(rulesContent).toContain("allow update: if isOwner(userId) && isValidUserUpdate(userId);");
    expect(rulesContent).toContain("data.uid == resource.data.uid");
    expect(rulesContent).toContain("data.createdAt == resource.data.createdAt");
    expect(rulesContent).toContain("isValidPreferences(data.preferences)");
  });

  it("validates movie subcollections (watchlist, favorites, watchHistory) with id parity and field allowlists", () => {
    expect(rulesContent).toContain("match /watchlist/{movieId}");
    expect(rulesContent).toContain("isValidMovieDoc(movieId, 'addedAt')");

    expect(rulesContent).toContain("match /favorites/{movieId}");
    expect(rulesContent).toContain("isValidMovieDoc(movieId, 'favoritedAt')");

    expect(rulesContent).toContain("match /watchHistory/{movieId}");
    expect(rulesContent).toContain("isValidMovieDoc(movieId, 'watchedAt')");

    expect(rulesContent).toContain("data.keys().hasAll(['id', 'title', timestampField])");
    expect(rulesContent).toContain("string(data.id) == movieId");
  });

  it("validates searchHistory subcollection fields and bounds", () => {
    expect(rulesContent).toContain("match /searchHistory/{searchId}");
    expect(rulesContent).toContain("isValidSearchHistoryDoc()");
    expect(rulesContent).toContain("data.keys().hasAll(['query', 'searchedAt'])");
    expect(rulesContent).toContain("data.keys().hasOnly(['query', 'recommendedTitles', 'searchedAt'])");
    expect(rulesContent).toContain("data.query is string && data.query.size() >= 1 && data.query.size() <= 500");
  });
});
