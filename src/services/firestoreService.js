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
        preferences: {
          lang: "en",
          adultContent: false,
        },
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
    return snap.exists() ? snap.data() : null;
  } catch (error) {
    console.warn("[FIRESTORE] getUserProfile error:", error.message);
    return null;
  }
}

/**
 * Clean a movie object to only save needed fields to Firestore.
 */
function sanitizeMovieData(movie) {
  return {
    id: movie.id,
    title: movie.title || movie.name || movie.original_title || "Untitled",
    poster_path: movie.poster_path || "",
    backdrop_path: movie.backdrop_path || "",
    vote_average: movie.vote_average || 0,
    release_date: movie.release_date || movie.first_air_date || "",
    overview: movie.overview || "",
    genre_ids: movie.genre_ids || [],
  };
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
    return snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }));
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
        const list = snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }));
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
        const list = snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }));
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
 * Records a movie in the user's watch history.
 */
export async function recordWatchHistory(uid, movie) {
  if (!uid || !movie || !movie.id) return;
  try {
    const movieRef = doc(db, "users", uid, "watchHistory", String(movie.id));
    await setDoc(movieRef, {
      ...sanitizeMovieData(movie),
      watchedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn("[FIRESTORE] recordWatchHistory error:", error.message);
  }
}

/**
 * Fetches recent watch history for a user.
 */
export async function getWatchHistory(uid, limitCount = 12) {
  if (!uid) return [];
  try {
    const q = query(
      collection(db, "users", uid, "watchHistory"),
      orderBy("watchedAt", "desc"),
      limit(limitCount)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...d.data(), id: Number(d.id) || d.id }));
  } catch (error) {
    console.warn("[FIRESTORE] getWatchHistory error:", error.message);
    return [];
  }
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
export async function getSearchHistory(uid, limitCount = 10) {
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
 * Clears all AI search history records for the user.
 */
export async function clearSearchHistory(uid) {
  if (!uid) return;
  try {
    const q = query(collection(db, "users", uid, "searchHistory"), limit(50));
    const snapshot = await getDocs(q);
    const deletePromises = snapshot.docs.map((d) => deleteDoc(d.ref));
    await Promise.all(deletePromises);
  } catch (error) {
    console.warn("[FIRESTORE] clearSearchHistory error:", error.message);
  }
}
