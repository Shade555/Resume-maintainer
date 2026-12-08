# Multi-stage Dockerfile for CommitCV (Next.js standalone + Typst CLI)
FROM node:22-bookworm-slim AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY scripts ./scripts
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV DOCKER_BUILD=true
RUN node scripts/copy-assets.mjs && npm run build

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Install curl + tar to fetch lightweight Typst CLI binary (<50MB, zero TeX Live bloat)
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates xz-utils \
  && ARCH=$(uname -m) \
  && if [ "$ARCH" = "x86_64" ]; then TYPST_TARGET="x86_64-unknown-linux-musl"; else TYPST_TARGET="aarch64-unknown-linux-musl"; fi \
  && curl -fsSL "https://github.com/typst/typst/releases/download/v0.13.1/typst-${TYPST_TARGET}.tar.xz" -o /tmp/typst.tar.xz \
  && tar -xf /tmp/typst.tar.xz -C /tmp \
  && mv /tmp/typst-${TYPST_TARGET}/typst /usr/local/bin/typst \
  && chmod +x /usr/local/bin/typst \
  && rm -rf /tmp/typst* /var/lib/apt/lists/*

COPY --from=builder /app/public ./public
COPY --from=builder /app/templates ./templates
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]
