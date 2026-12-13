# syntax=docker/dockerfile:1.7
FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /workspace

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

RUN pnpm install --frozen-lockfile --filter @techkraft/api...

COPY tsconfig.base.json ./
COPY apps/api apps/api

# Used by Docker Compose for bind-mounted watch mode. Source and dev dependencies stay
# in the image so the host repository can be mounted over /workspace without hiding them.
FROM base AS development
CMD ["pnpm", "--filter", "@techkraft/api", "dev"]

FROM base AS build
RUN pnpm --filter @techkraft/api build \
  && pnpm --filter @techkraft/api --prod deploy --legacy /prod/api

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /prod/api ./
# pnpm deploy does not include build output because dist is ignored by the package
# manager's packing rules. Copy the compiled application explicitly.
COPY --from=build --chown=node:node /workspace/apps/api/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]
