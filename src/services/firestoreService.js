import {
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  addDoc,
  writeBatch,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../utils/firestoreDb";
import { DEFAULT_USER_PREFERENCES } from "../utils/constants";

const TRANSIENT_FIRESTORE_CODES = new Set([
  "unavailable",
  "deadline-exceeded",
  "aborted",
  "resource-exhausted",
]);

let lastRecordedWatch = { key: null, timestamp: 0 };

/**
 * Converts Firestore Timestamps / Date objects into serializable epoch milliseconds.
 */
export function normalizeTimestamp(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  if (typeof value?.toMillis === "function") return value.toMillis();
  if (typeof value?.seconds === "number") {
    return value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

/**
 * Determines whether a Firestore error is transient and safe to retry for idempotent reads.
 */
export function isTransientFirestoreError(error) {
  const code = String(error?.code || "").replace(/^firestore\//, "");
  return TRANSIENT_FIRESTORE_CODES.has(code);
}

/**
 * Retries idempotent Firestore read operations with bounded exponential backoff.
 * Note: Mutations are NOT retried here because Firestore's native persistent write queue
 * handles offline mutations without creating duplicate writes.
 */
export async function withFirestoreReadRetry(
  operation,
  { maxRetries = 2, baseDelayMs = 150 } = {}
) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientFirestoreError(error) || attempt === maxRetries) {
        throw error;
      }
      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

/**
 * Normalizes Firestore preferences with defaults.
 */
export function normalizePreferences(prefs = {}) {
  return {
    ...DEFAULT_USER_PREFERENCES,
    ...(prefs && typeof prefs === "object" ? prefs : {}),
    favoriteGenres: Array.isArray(prefs?.favoriteGenres)
      ? prefs.favoriteGenres
      : [],
    preferredMoods: Array.isArray(prefs?.preferredMoods)
      ? prefs.preferredMoods
      : [],
    excludeGenres: Array.isArray(prefs?.excludeGenres)
      ? prefs.excludeGenres
      : [],
    preferredDecade: prefs?.preferredDecade || "all",
    preferredRuntime: prefs?.preferredRuntime || "all",
    lang: prefs?.lang || "en",
    adultContent: Boolean(prefs?.adultContent),
    usePersonalization:
      prefs?.usePersonalization !== undefined
        ? Boolean(prefs.usePersonalization)
        : true,
  };
}

/**
 * Extracts snapshot metadata cleanly for stale-data and pending-write reconciliation.
 */
function extractSnapshotMeta(snapshot) {
  return {
    fromCache: Boolean(snapshot?.metadata?.fromCache),
    hasPendingWrites: Boolean(snapshot?.metadata?.hasPendingWrites),
  };
}

/**
 * Normalizes a Firestore movie document into a Redux-serializable object.
 */
function normalizeMovieDoc(docSnap) {
  const data = docSnap.data ? docSnap.data() : docSnap;
  const rawId = docSnap.id ?? data.id;
  const numericId = Number(rawId);
  const id = !Number.isNaN(numericId) && String(numericId) === String(rawId)
    ? numericId
    : rawId;

  return {
    ...data,
    id,
    addedAt: normalizeTimestamp(data.addedAt),
    favoritedAt: normalizeTimestamp(data.favoritedAt),
    watchedAt: normalizeTimestamp(data.watchedAt),
  };
}

/**
 * Creates or selectively updates the user profile document in Firestore.
 * Avoids redundant writes on every login when existing profile fields match.
 */
export async function createUserDocument(user, additionalData = {}) {
  if (!user || !user.uid) return null;

  const userRef = doc(db, "users", user.uid);
  const userSnapshot = await withFirestoreReadRetry(() => getDoc(userRef));

  if (!userSnapshot.exists()) {
    const { displayName, email, photoURL } = user;
    await setDoc(userRef, {
      uid: user.uid,
      displayName:
        displayName || additionalData.displayName || "Netflix Explorer",
      email: email || "",
      photoURL: photoURL || additionalData.photoURL || "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      preferences: DEFAULT_USER_PREFERENCES,
      ...additionalData,
    });
    return userRef;
  }

  const existing = userSnapshot.data() || {};
  const updates = {};
  if (
    additionalData.displayName &&
    additionalData.displayName !== existing.displayName
  ) {
    updates.displayName = additionalData.displayName;
  }
  if (
    additionalData.photoURL &&
    additionalData.photoURL !== existing.photoURL
  ) {
    updates.photoURL = additionalData.photoURL;
  }

  if (Object.keys(updates).length > 0) {
    await setDoc(
      userRef,
      {
        ...updates,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  return userRef;
}

/**
 * Fetches the user profile document.
 */
export async function getUserProfile(uid) {
  if (!uid) return null;
  const userRef = doc(db, "users", uid);
  const snap = await withFirestoreReadRetry(() => getDoc(userRef));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    createdAt: normalizeTimestamp(data.createdAt),
    updatedAt: normalizeTimestamp(data.updatedAt),
    preferences: normalizePreferences(data.preferences),
  };
}

/**
 * Real-time subscription to the user's profile and preferences.
 * Preserves existing state on error by invoking `onError` instead of resetting data.
 */
export function subscribeToUserProfile(uid, callback, onError = null) {
  if (!uid) return () => {};
  const userRef = doc(db, "users", uid);
  return onSnapshot(
    userRef,
    { includeMetadataChanges: true },
    (snap) => {
      const meta = extractSnapshotMeta(snap);
      if (snap.exists()) {
        const data = snap.data();
        callback(
          {
            ...data,
            createdAt: normalizeTimestamp(data.createdAt),
            updatedAt: normalizeTimestamp(data.updatedAt),
            preferences: normalizePreferences(data.preferences),
          },
          meta
        );
      } else {
        callback({ preferences: DEFAULT_USER_PREFERENCES }, meta);
      }
    },
    (error) => {
      console.error("[FIRESTORE] User profile listener error:", error);
      if (onError) onError(error);
    }
  );
}

/**
 * Persists user discovery & profile preferences to Firestore.
 */
export async function updateUserPreferences(uid, preferences) {
  if (!uid) throw new Error("User ID is required to update preferences");
  const userRef = doc(db, "users", uid);
  const normalized = normalizePreferences(preferences);
  await setDoc(
    userRef,
    {
      preferences: normalized,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  return {
    ...normalized,
    updatedAt: Date.now(),
  };
}

/**
 * Clean a movie object to only save needed fields to Firestore.
 */
function sanitizeMovieData(movie) {
  const genreIds =
    Array.isArray(movie.genre_ids) && movie.genre_ids.length > 0
      ? movie.genre_ids
      : Array.isArray(movie.genres)
      ? movie.genres.map((g) => g.id).filter(Boolean)
      : [];

  return {
    id: movie.id,
    title: String(
      movie.title || movie.name || movie.original_title || "Untitled"
    ).slice(0, 300),
    poster_path: movie.poster_path || "",
    backdrop_path: movie.backdrop_path || "",
    vote_average:
      typeof movie.vote_average === "number"
        ? Math.min(10, Math.max(0, movie.vote_average))
        : 0,
    release_date: movie.release_date || movie.first_air_date || "",
    overview: String(movie.overview || "").slice(0, 5000),
    genre_ids: genreIds.slice(0, 20),
  };
}

/**
 * Deduplicates movie array by stringified ID preserving order.
 */
function deduplicateMovies(movies) {
  const seen = new Set();
  const unique = [];
  for (const movie of movies) {
    if (!movie || movie.id === undefined || movie.id === null) continue;
    const key = String(movie.id);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(movie);
    }
  }
  return unique;
}

/**
 * Adds a movie to the user's Watchlist (subcollection `users/{uid}/watchlist/{movieId}`).
 */
export async function addToWatchlist(uid, movie) {
  if (!uid || !movie || !movie.id) {
    throw new Error("User ID and movie are required");
  }
  const movieRef = doc(db, "users", uid, "watchlist", String(movie.id));
  const sanitized = sanitizeMovieData(movie);
  await setDoc(movieRef, {
    ...sanitized,
    addedAt: serverTimestamp(),
  });
  return {
    ...sanitized,
    addedAt: Date.now(),
  };
}

/**
 * Removes a movie from the user's Watchlist.
 */
export async function removeFromWatchlist(uid, movieId) {
  if (!uid || !movieId) throw new Error("User ID and movie ID are required");
  const movieRef = doc(db, "users", uid, "watchlist", String(movieId));
  await deleteDoc(movieRef);
  return movieId;
}

/**
 * Fetches the user's entire Watchlist.
 */
export async function getWatchlist(uid) {
  if (!uid) return [];
  const q = query(
    collection(db, "users", uid, "watchlist"),
    orderBy("addedAt", "desc")
  );
  const snapshot = await withFirestoreReadRetry(() => getDocs(q));
  return deduplicateMovies(snapshot.docs.map(normalizeMovieDoc));
}

/**
 * Real-time subscription to the user's Watchlist.
 * Preserves existing state on error via `onError`.
 */
export function subscribeToWatchlist(uid, callback, onError = null) {
  if (!uid) return () => {};
  const q = query(
    collection(db, "users", uid, "watchlist"),
    orderBy("addedAt", "desc")
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = deduplicateMovies(snapshot.docs.map(normalizeMovieDoc));
      callback(list, extractSnapshotMeta(snapshot));
    },
    (error) => {
      console.error("[FIRESTORE] Watchlist listener error:", error);
      if (onError) onError(error);
    }
  );
}

/**
 * Adds a movie to the user's Favorites (subcollection `users/{uid}/favorites/{movieId}`).
 */
export async function addToFavorites(uid, movie) {
  if (!uid || !movie || !movie.id) {
    throw new Error("User ID and movie are required");
  }
  const movieRef = doc(db, "users", uid, "favorites", String(movie.id));
  const sanitized = sanitizeMovieData(movie);
  await setDoc(movieRef, {
    ...sanitized,
    favoritedAt: serverTimestamp(),
  });
  return {
    ...sanitized,
    favoritedAt: Date.now(),
  };
}

/**
 * Removes a movie from the user's Favorites.
 */
export async function removeFromFavorites(uid, movieId) {
  if (!uid || !movieId) throw new Error("User ID and movie ID are required");
  const movieRef = doc(db, "users", uid, "favorites", String(movieId));
  await deleteDoc(movieRef);
  return movieId;
}

/**
 * Real-time subscription to the user's Favorites.
 */
export function subscribeToFavorites(uid, callback, onError = null) {
  if (!uid) return () => {};
  const q = query(
    collection(db, "users", uid, "favorites"),
    orderBy("favoritedAt", "desc")
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = deduplicateMovies(snapshot.docs.map(normalizeMovieDoc));
      callback(list, extractSnapshotMeta(snapshot));
    },
    (error) => {
      console.error("[FIRESTORE] Favorites listener error:", error);
      if (onError) onError(error);
    }
  );
}

/**
 * Records a movie in the user's watch history (deduplicated by movieId doc key).
 * Lightly throttles identical consecutive opens within 5s to avoid redundant writes.
 */
export async function recordWatchHistory(uid, movie) {
  if (!uid || !movie || !movie.id) {
    throw new Error("User ID and movie are required");
  }

  const sanitized = sanitizeMovieData(movie);
  const cacheKey = `${uid}:${movie.id}`;
  const now = Date.now();
  if (lastRecordedWatch.key === cacheKey && now - lastRecordedWatch.timestamp < 5000) {
    return { ...sanitized, watchedAt: now };
  }
  lastRecordedWatch = { key: cacheKey, timestamp: now };

  const movieRef = doc(db, "users", uid, "watchHistory", String(movie.id));
  await setDoc(movieRef, {
    ...sanitized,
    watchedAt: serverTimestamp(),
  });

  return {
    ...sanitized,
    watchedAt: now,
  };
}

/**
 * Fetches recent watch history for a user.
 */
export async function getWatchHistory(uid, limitCount = 20) {
  if (!uid) return [];
  const q = query(
    collection(db, "users", uid, "watchHistory"),
    orderBy("watchedAt", "desc"),
    limit(limitCount)
  );
  const snapshot = await withFirestoreReadRetry(() => getDocs(q));
  return deduplicateMovies(snapshot.docs.map(normalizeMovieDoc));
}

/**
 * Real-time subscription to the user's watch history.
 */
export function subscribeToWatchHistory(
  uid,
  callback,
  limitCount = 20,
  onError = null
) {
  if (!uid) return () => {};
  const q = query(
    collection(db, "users", uid, "watchHistory"),
    orderBy("watchedAt", "desc"),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = deduplicateMovies(snapshot.docs.map(normalizeMovieDoc));
      callback(list, extractSnapshotMeta(snapshot));
    },
    (error) => {
      console.error("[FIRESTORE] Watch history listener error:", error);
      if (onError) onError(error);
    }
  );
}

/**
 * Removes a single movie from the user's watch history.
 */
export async function removeFromWatchHistory(uid, movieId) {
  if (!uid || !movieId) throw new Error("User ID and movie ID are required");
  const movieRef = doc(db, "users", uid, "watchHistory", String(movieId));
  await deleteDoc(movieRef);
  return movieId;
}

/**
 * Atomically clears watch history records for the user using writeBatch.
 */
export async function clearWatchHistory(uid) {
  if (!uid) throw new Error("User ID is required");
  const q = query(collection(db, "users", uid, "watchHistory"), limit(500));
  const snapshot = await withFirestoreReadRetry(() => getDocs(q));
  if (snapshot.docs.length === 0) return;

  const batch = writeBatch(db);
  snapshot.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

/**
 * Stores an AI recommendation prompt and result titles in the user's search history.
 * Throws on failure so callers can surface actionable sync warnings.
 */
export async function recordSearchHistory(
  uid,
  queryText,
  recommendedTitles = []
) {
  if (!uid || !queryText) {
    throw new Error("User ID and search query are required");
  }
  const historyCol = collection(db, "users", uid, "searchHistory");
  const cleanQuery = queryText.trim().slice(0, 500);
  const cleanTitles = Array.isArray(recommendedTitles)
    ? recommendedTitles.slice(0, 20).map((t) => String(t))
    : [];

  const docRef = await addDoc(historyCol, {
    query: cleanQuery,
    recommendedTitles: cleanTitles,
    searchedAt: serverTimestamp(),
  });

  return {
    id: docRef.id,
    query: cleanQuery,
    recommendedTitles: cleanTitles,
    searchedAt: Date.now(),
  };
}

/**
 * Retrieves the user's AI search history.
 */
export async function getSearchHistory(uid, limitCount = 15) {
  if (!uid) return [];
  const q = query(
    collection(db, "users", uid, "searchHistory"),
    orderBy("searchedAt", "desc"),
    limit(limitCount)
  );
  const snapshot = await withFirestoreReadRetry(() => getDocs(q));
  return snapshot.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      searchedAt: normalizeTimestamp(data.searchedAt),
    };
  });
}

/**
 * Real-time subscription to the user's AI search history.
 */
export function subscribeToSearchHistory(
  uid,
  callback,
  limitCount = 15,
  onError = null
) {
  if (!uid) return () => {};
  const q = query(
    collection(db, "users", uid, "searchHistory"),
    orderBy("searchedAt", "desc"),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ...data,
          searchedAt: normalizeTimestamp(data.searchedAt),
        };
      });
      callback(list, extractSnapshotMeta(snapshot));
    },
    (error) => {
      console.error("[FIRESTORE] Search history listener error:", error);
      if (onError) onError(error);
    }
  );
}

/**
 * Atomically clears AI search history records for the user using writeBatch.
 */
export async function clearSearchHistory(uid) {
  if (!uid) throw new Error("User ID is required");
  const q = query(collection(db, "users", uid, "searchHistory"), limit(500));
  const snapshot = await withFirestoreReadRetry(() => getDocs(q));
  if (snapshot.docs.length === 0) return;

  const batch = writeBatch(db);
  snapshot.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}
