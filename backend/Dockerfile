# syntax=docker/dockerfile:1
# Çok aşamalı imaj: "dev" (docker-compose.yml) ve "prod" (docker-compose.prod.yml)

# ---------- Ortak taban: Chromium (PDF) + openssl (Prisma) ----------
#: Docker içinde Chromium sandbox'ını (setuid yardımcı) çalıştırır; --no-sandbox gerekmez
FROM node:22-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl chromium fonts-dejavu-core tini \
  && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
WORKDIR /app

# ---------- Bağımlılıklar ----------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npx prisma generate

# ---------- Geliştirme ----------
FROM deps AS dev
COPY . .
RUN mkdir -p uploads && chown -R node:node /app
USER node
EXPOSE 3000
ENTRYPOINT ["/usr/bin/tini", "--"]
# Şema volume ile bağlandığı için Prisma client açılışta yeniden üretilir
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run dev"]

# ---------- Derleme ----------
FROM deps AS build
COPY . .
RUN npm run build && npm prune --omit=dev

# ---------- Üretim ----------
FROM base AS prod
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/prisma.config.ts /app/package.json ./
RUN mkdir -p uploads && chown node:node uploads
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/server.js"]
