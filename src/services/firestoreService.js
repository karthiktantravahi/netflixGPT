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
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../utils/firebase";
import { DEFAULT_USER_PREFERENCES } from "../utils/constants";

/**
 * Normalizes Firestore preferences with defaults.
 */
export function normalizePreferences(prefs = {}) {
  return {
    ...DEFAULT_USER_PREFERENCES,
    ...(prefs && typeof prefs === "object" ? prefs : {}),
    favoriteGenres: Array.isArray(prefs?.favoriteGenres) ? prefs.favoriteGenres : [],
    preferredMoods: Array.isArray(prefs?.preferredMoods) ? prefs.preferredMoods : [],
    excludeGenres: Array.isArray(prefs?.excludeGenres) ? prefs.excludeGenres : [],
    preferredDecade: prefs?.preferredDecade || "all",
    preferredRuntime: prefs?.preferredRuntime || "all",
    lang: prefs?.lang || "en",
    adultContent: Boolean(prefs?.adultContent),
    usePersonalization:
      prefs?.usePersonalization !== undefined ? Boolean(prefs.usePersonalization) : true,
  };
}

/**
 * Creates or updates the user profile document in Firestore.
 */
export async function createUserDocument(user, additionalData = {}) {
  if (!user || !user.uid) return null;

  const userRef = doc(db, "users", user.uid);
  try {
    const userSnapshot = await getDoc(userRef);

    if (!userSnapshot.exists()) {
      const { displayName, email, photoURL } = user;
      const createdAt = serverTimestamp();

      await setDoc(userRef, {
        uid: user.uid,
        displayName: displayName || additionalData.displayName || "Netflix Explorer",
        email: email || "",
        photoURL: photoURL || additionalData.photoURL || "",
        createdAt,
        preferences: DEFAULT_USER_PREFERENCES,
        ...additionalData,
      });
    } else if (additionalData && Object.keys(additionalData).length > 0) {
      await setDoc(
        userRef,
        {
          ...additionalData,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return userRef;
  } catch (error) {
    console.warn("[FIRESTORE] createUserDocument error:", error.message);
    return null;
  }
}

/**
 * Fetches the user profile document.
 */
export async function getUserProfile(uid) {
  if (!uid) return null;
  try {
    const userRef = doc(db, "users", uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ...data,
      preferences: normalizePreferences(data.preferences),
    };
  } catch (error) {
    console.warn("[FIRESTORE] getUserProfile error:", error.message);
    return null;
  }
}

/**
 * Real-time subscription to the user's profile and preferences.
 */
export function subscribeToUserProfile(uid, callback) {
  if (!uid) return () => {};
  try {
    const userRef = doc(db, "users", uid);
    return onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          callback({
            ...data,
            preferences: normalizePreferences(data.preferences),
          });
        } else {
          callback({ preferences: DEFAULT_USER_PREFERENCES });
        }
      },
      (error) => {
        console.warn("[FIRESTORE] User profile listener error:", error.message);
        callback({ preferences: DEFAULT_USER_PREFERENCES });
      }
    );
  } catch (err) {
    console.warn("[FIRESTORE] Failed to subscribe to user profile:", err.message);
    return () => {};
  }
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
  return normalized;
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
    title: movie.title || movie.name || movie.original_title || "Untitled",
    poster_path: movie.poster_path || "",
    backdrop_path: movie.backdrop_path || "",
    vote_average: movie.vote_average || 0,
    release_date: movie.release_date || movie.first_air_date || "",
    overview: movie.overview || "",
    genre_ids: genreIds,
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
  if (!uid || !movie || !movie.id) throw new Error("User ID and movie are required");
  const movieRef = doc(db, "users", uid, "watchlist", String(movie.id));
  const data = {
    ...sanitizeMovieData(movie),
    addedAt: serverTimestamp(),
  };
  await setDoc(movieRef, data);
  return data;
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
  try {
    const q = query(collection(db, "users", uid, "watchlist"), orderBy("addedAt", "desc"));
    const snapshot = await getDocs(q);
    return deduplicateMovies(
      snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }))
    );
  } catch (error) {
    console.warn("[FIRESTORE] getWatchlist error:", error.message);
    return [];
  }
}

/**
 * Real-time subscription to the user's Watchlist.
 */
export function subscribeToWatchlist(uid, callback) {
  if (!uid) return () => {};
  try {
    const q = query(collection(db, "users", uid, "watchlist"), orderBy("addedAt", "desc"));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = deduplicateMovies(
          snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }))
        );
        callback(list);
      },
      (error) => {
        console.warn("[FIRESTORE] Watchlist listener error:", error.message);
        callback([]);
      }
    );
  } catch (err) {
    console.warn("[FIRESTORE] Failed to subscribe to watchlist:", err.message);
    return () => {};
  }
}

/**
 * Adds a movie to the user's Favorites (subcollection `users/{uid}/favorites/{movieId}`).
 */
export async function addToFavorites(uid, movie) {
  if (!uid || !movie || !movie.id) throw new Error("User ID and movie are required");
  const movieRef = doc(db, "users", uid, "favorites", String(movie.id));
  const data = {
    ...sanitizeMovieData(movie),
    favoritedAt: serverTimestamp(),
  };
  await setDoc(movieRef, data);
  return data;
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
export function subscribeToFavorites(uid, callback) {
  if (!uid) return () => {};
  try {
    const q = query(collection(db, "users", uid, "favorites"), orderBy("favoritedAt", "desc"));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = deduplicateMovies(
          snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }))
        );
        callback(list);
      },
      (error) => {
        console.warn("[FIRESTORE] Favorites listener error:", error.message);
        callback([]);
      }
    );
  } catch (err) {
    console.warn("[FIRESTORE] Failed to subscribe to favorites:", err.message);
    return () => {};
  }
}

/**
 * Records a movie in the user's watch history (deduplicated by movieId doc key).
 */
export async function recordWatchHistory(uid, movie) {
  if (!uid || !movie || !movie.id) return null;
  try {
    const movieRef = doc(db, "users", uid, "watchHistory", String(movie.id));
    const sanitized = sanitizeMovieData(movie);
    await setDoc(movieRef, {
      ...sanitized,
      watchedAt: serverTimestamp(),
    });
    return sanitized;
  } catch (error) {
    console.warn("[FIRESTORE] recordWatchHistory error:", error.message);
    return null;
  }
}

/**
 * Fetches recent watch history for a user.
 */
export async function getWatchHistory(uid, limitCount = 20) {
  if (!uid) return [];
  try {
    const q = query(
      collection(db, "users", uid, "watchHistory"),
      orderBy("watchedAt", "desc"),
      limit(limitCount)
    );
    const snapshot = await getDocs(q);
    return deduplicateMovies(
      snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }))
    );
  } catch (error) {
    console.warn("[FIRESTORE] getWatchHistory error:", error.message);
    return [];
  }
}

/**
 * Real-time subscription to the user's watch history.
 */
export function subscribeToWatchHistory(uid, callback, limitCount = 20) {
  if (!uid) return () => {};
  try {
    const q = query(
      collection(db, "users", uid, "watchHistory"),
      orderBy("watchedAt", "desc"),
      limit(limitCount)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const list = deduplicateMovies(
          snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }))
        );
        callback(list);
      },
      (error) => {
        console.warn("[FIRESTORE] Watch history listener error:", error.message);
        callback([]);
      }
    );
  } catch (err) {
    console.warn("[FIRESTORE] Failed to subscribe to watch history:", err.message);
    return () => {};
  }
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
 * Clears all watch history records for the user.
 */
export async function clearWatchHistory(uid) {
  if (!uid) throw new Error("User ID is required");
  const q = query(collection(db, "users", uid, "watchHistory"), limit(100));
  const snapshot = await getDocs(q);
  const deletePromises = snapshot.docs.map((d) => deleteDoc(d.ref));
  await Promise.all(deletePromises);
}

/**
 * Stores an AI recommendation prompt and result titles in the user's search history.
 */
export async function recordSearchHistory(uid, queryText, recommendedTitles = []) {
  if (!uid || !queryText) return;
  try {
    const historyCol = collection(db, "users", uid, "searchHistory");
    await addDoc(historyCol, {
      query: queryText.trim(),
      recommendedTitles,
      searchedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn("[FIRESTORE] recordSearchHistory error:", error.message);
  }
}

/**
 * Retrieves the user's AI search history.
 */
export async function getSearchHistory(uid, limitCount = 15) {
  if (!uid) return [];
  try {
    const q = query(
      collection(db, "users", uid, "searchHistory"),
      orderBy("searchedAt", "desc"),
      limit(limitCount)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.warn("[FIRESTORE] getSearchHistory error:", error.message);
    return [];
  }
}

/**
 * Real-time subscription to the user's AI search history.
 */
export function subscribeToSearchHistory(uid, callback, limitCount = 15) {
  if (!uid) return () => {};
  try {
    const q = query(
      collection(db, "users", uid, "searchHistory"),
      orderBy("searchedAt", "desc"),
      limit(limitCount)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        callback(list);
      },
      (error) => {
        console.warn("[FIRESTORE] Search history listener error:", error.message);
        callback([]);
      }
    );
  } catch (err) {
    console.warn("[FIRESTORE] Failed to subscribe to search history:", err.message);
    return () => {};
  }
}

/**
 * Clears all AI search history records for the user.
 */
export async function clearSearchHistory(uid) {
  if (!uid) throw new Error("User ID is required");
  const q = query(collection(db, "users", uid, "searchHistory"), limit(50));
  const snapshot = await getDocs(q);
  const deletePromises = snapshot.docs.map((d) => deleteDoc(d.ref));
  await Promise.all(deletePromises);
}
