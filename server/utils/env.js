import dotenv from "dotenv";

dotenv.config();

const requiredServerEnv = [
  "GEMINI_API_KEY",
  "TMDB_API_KEY",
  "FIREBASE_SERVICE_ACCOUNT_KEY",
  "FIREBASE_PROJECT_ID",
];

function hasEnvValue(val) {
  return typeof val === "string" && val.trim().length > 0;
}

export function getServerConfigStatus() {
  return {
    geminiConfigured:
      hasEnvValue(process.env.GEMINI_API_KEY) ||
      hasEnvValue(process.env.VITE_GEMINI_KEY),
    tmdbConfigured:
      hasEnvValue(process.env.TMDB_API_KEY) ||
      hasEnvValue(process.env.VITE_TMDB_KEY),
    firebaseAdminConfigured: hasEnvValue(
      process.env.FIREBASE_SERVICE_ACCOUNT_KEY
    ),
    firebaseProjectConfigured:
      hasEnvValue(process.env.FIREBASE_PROJECT_ID) ||
      hasEnvValue(process.env.VITE_FIREBASE_PROJECT_ID),
  };
}

export function validateServerEnv() {
  const missing = requiredServerEnv.filter((key) => !hasEnvValue(process.env[key]));
  if (missing.length > 0) {
    console.warn(
      `[SECURITY/ENV] Warning: Missing recommended server environment variables: ${missing.join(
        ", "
      )}. Readiness checks will report not_ready until configured.`
    );
  } else {
    console.log(
      "[SECURITY/ENV] Server environment variables successfully validated."
    );
  }

  if (
    process.env.NODE_ENV === "production" &&
    !hasEnvValue(process.env.CORS_ORIGINS) &&
    !hasEnvValue(process.env.CLIENT_URL)
  ) {
    console.error(
      "[SECURITY/CORS] Error: CORS_ORIGINS is not configured in production. Browser requests with an Origin header will be rejected."
    );
  }
}
