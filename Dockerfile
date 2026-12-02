# Production container for Netflix GPT Express API Backend (Google Cloud Run)
# Secrets (GEMINI_API_KEY, TMDB_API_KEY, FIREBASE_SERVICE_ACCOUNT_KEY) MUST be injected
# at runtime via Cloud Run / Google Cloud Secret Manager — NEVER baked into this image.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Run as non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server

USER appuser

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/api/health', { signal: AbortSignal.timeout(4000) }).then(async r => { await r.body?.cancel(); process.exitCode = r.ok ? 0 : 1; }).catch(() => { process.exitCode = 1; })"

CMD ["node", "server/index.js"]
