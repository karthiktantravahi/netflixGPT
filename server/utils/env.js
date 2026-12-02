import dotenv from "dotenv";

dotenv.config();

const requiredServerEnv = ["GEMINI_API_KEY"];

export function getServerConfigStatus() {
  return {
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_KEY
    ),
    tmdbConfigured: Boolean(
      process.env.TMDB_API_KEY || process.env.VITE_TMDB_KEY
    ),
    firebaseAdminConfigured: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_KEY),
    firebaseProjectConfigured: Boolean(
      process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID
    ),
  };
}

export function validateServerEnv() {
  const missing = requiredServerEnv.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.warn(
      `[SECURITY/ENV] Warning: Missing recommended server environment variables: ${missing.join(
        ", "
      )}. AI endpoints will return helpful error messages until configured in .env.`
    );
  } else {
    console.log(
      "[SECURITY/ENV] Server environment variables successfully validated."
    );
  }
}
