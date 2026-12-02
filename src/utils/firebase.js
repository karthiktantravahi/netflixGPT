import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  connectFirestoreEmulator,
} from "firebase/firestore";

// Read Firebase configuration from Vite environment variables with graceful fallbacks
const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    "AIzaSyA8JRvw-I85G3lTMqxmeWt5lBcjTRbyc4g",
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    "netflix-gpt-53bb2.firebaseapp.com",
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID || "netflix-gpt-53bb2",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    "netflix-gpt-53bb2.firebasestorage.app",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "478693044101",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    "1:478693044101:web:08cfc03c39980b35501eec",
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-YDBW3STX92",
};

// Initialize Firebase App
export const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication
export const auth = getAuth(app);

// Initialize Cloud Firestore with multi-tab persistent local cache where supported
let firestoreDb;
try {
  if (typeof window !== "undefined" && typeof indexedDB !== "undefined") {
    firestoreDb = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } else {
    firestoreDb = getFirestore(app);
  }
} catch {
  firestoreDb = getFirestore(app);
}

export const db = firestoreDb;

// Optional local Firebase Emulator Suite hookup for development/testing
if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === "true") {
  try {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  } catch (err) {
    console.warn("[FIREBASE] Emulator connection skipped:", err.message);
  }
}

// Graceful analytics initialization (safe in test/SSR/unsupported environments)
export let analytics = null;
if (typeof window !== "undefined") {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  });
}

export default app;
