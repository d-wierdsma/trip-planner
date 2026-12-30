# Stage 1: Build Vite frontend
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY index.html vite.config.js ./
COPY public ./public
COPY shared ./shared
COPY src ./src
RUN npm run build

# Stage 2: Lightweight production runtime
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev && mkdir -p /app/data && chown -R node:node /app

COPY --chown=node:node server.js ./
COPY --chown=node:node shared ./shared
COPY --chown=node:node --from=builder /app/dist ./dist

USER node
EXPOSE 3000
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
