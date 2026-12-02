import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, connectAuthEmulator } from "firebase/auth";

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

// Optional local Firebase Auth Emulator hookup for development/testing
if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === "true") {
  try {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
  } catch (err) {
    console.warn("[FIREBASE] Auth emulator connection skipped:", err.message);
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
