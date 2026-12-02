import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

let isFirebaseAdminInitialized = false;
let hasServiceAccountCredentials = false;

// Initialize Firebase Admin if service account or project ID is configured
try {
  const existingApps = getApps();
  if (existingApps.length === 0) {
    const projectId =
      process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;

    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      initializeApp({
        credential: cert(serviceAccount),
        projectId,
      });
      isFirebaseAdminInitialized = true;
      hasServiceAccountCredentials = true;
    } else if (projectId) {
      initializeApp({
        projectId,
      });
      isFirebaseAdminInitialized = true;
    }
  } else {
    isFirebaseAdminInitialized = true;
    hasServiceAccountCredentials = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  }
} catch (error) {
  console.warn(
    "[AUTH/FIREBASE-ADMIN] Note: Firebase Admin running without service account.",
    error.message
  );
}

/**
 * Middleware to verify Firebase ID tokens on protected routes.
 */
export async function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Unauthorized",
      message: "Authorization header with 'Bearer <token>' is required.",
    });
  }

  const idToken = authHeader.split("Bearer ")[1]?.trim();
  if (!idToken) {
    return res.status(401).json({
      error: "Unauthorized",
      message: "Bearer token missing from Authorization header.",
    });
  }

  try {
    if (isFirebaseAdminInitialized) {
      try {
        const decodedToken = await getAuth().verifyIdToken(idToken);
        req.user = decodedToken;
        return next();
      } catch (verifyErr) {
        // Only fall back in local dev if service account credentials are NOT configured
        if (!hasServiceAccountCredentials && process.env.NODE_ENV !== "production") {
          console.warn(
            "[AUTH] Admin SDK lacks service account in local dev mode. Proceeding with dev context."
          );
          req.user = { uid: "dev-user", email: "dev@netflixgpt.local" };
          return next();
        }
        return res.status(401).json({
          error: "Unauthorized",
          message: "Invalid or expired Firebase ID token.",
          details: verifyErr.message,
        });
      }
    } else if (process.env.NODE_ENV !== "production") {
      req.user = { uid: "authenticated-client" };
      return next();
    } else {
      return res.status(503).json({
        error: "Service Unavailable",
        message: "Server authentication is not configured.",
      });
    }
  } catch {
    return res.status(500).json({
      error: "Authentication Error",
      message: "Internal error during token verification.",
    });
  }
}
