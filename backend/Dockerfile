# Build context is the repository root (the seed step needs ../data).
#   docker build -f backend/Dockerfile .
ARG NODE_VERSION=22

# ---- Stage 1: production dependencies only -----------------------------------
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
# Cache mount keeps the npm cache between builds without bloating the image.
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev

# ---- Stage 2: runtime ----------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production \
    PORT=5000
WORKDIR /app/backend

COPY --from=deps --chown=node:node /app/backend/node_modules ./node_modules
COPY --chown=node:node backend/ ./
COPY --chown=node:node data/ /app/data/

# Run as the unprivileged user that ships with the node image.
USER node
EXPOSE 5000

# Readiness probe: returns non-zero unless /api/health answers 200 (i.e. DB reachable).
HEALTHCHECK --interval=10s --timeout=3s --start-period=90s --retries=5 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/api/health" || exit 1

# node is PID 1 -> receives SIGTERM directly. Sequence: wait for DB -> seed -> API.
CMD ["node", "scripts/start.js"]
