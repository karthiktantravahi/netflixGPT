import dotenv from "dotenv";

dotenv.config();

const requiredServerEnv = ["GEMINI_API_KEY"];
const optionalServerEnv = ["TMDB_API_KEY", "PORT", "FIREBASE_PROJECT_ID"];

export function validateServerEnv() {
  const missing = requiredServerEnv.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.warn(
      `[SECURITY/ENV] Warning: Missing recommended server environment variables: ${missing.join(
        ", "
      )}. AI endpoints will return helpful error messages until configured in .env.`
    );
  } else {
    console.log("[SECURITY/ENV] Server environment variables successfully validated.");
  }
}
