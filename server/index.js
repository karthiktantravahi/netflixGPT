import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import aiRoutes from "./routes/ai.js";
import { validateServerEnv } from "./utils/env.js";

dotenv.config();
validateServerEnv();

const app = express();
const PORT = process.env.PORT || 5000;

// Security Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "Netflix GPT API Server",
  });
});

// AI & Movie routes
app.use("/api/ai", aiRoutes);

// 404 handler for unknown API routes
app.use((req, res, next) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({
      error: "Not Found",
      message: `API route ${req.originalUrl} does not exist.`,
    });
  }
  next();
});

// Central Error Handler
app.use((err, req, res, _next) => {
  console.error("[SERVER/ERROR]", err.stack);
  res.status(err.status || 500).json({
    error: err.name || "InternalServerError",
    message: err.message || "An unexpected error occurred.",
  });
});

app.listen(PORT, () => {
  console.log(`[NETFLIX-GPT] Server running securely on http://localhost:${PORT}`);
});

export default app;
