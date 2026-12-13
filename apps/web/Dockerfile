# syntax=docker/dockerfile:1.7
FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /workspace

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

RUN pnpm install --frozen-lockfile --filter @techkraft/web...

COPY tsconfig.base.json ./
COPY apps/web apps/web

# Used by Docker Compose for bind-mounted Vite HMR. Source and dev dependencies stay in
# the image so the host repository can be mounted over /workspace without hiding them.
FROM base AS development
CMD ["pnpm", "--filter", "@techkraft/web", "dev", "--host", "0.0.0.0"]

FROM base AS build
RUN pnpm --filter @techkraft/web build

FROM nginx:1.27-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/web/dist /usr/share/nginx/html
EXPOSE 80
