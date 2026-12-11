FROM node:24-bookworm-slim

WORKDIR /workspace
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/ packages/
RUN pnpm install --frozen-lockfile

COPY apps/web/ apps/web/

EXPOSE 5173
CMD ["pnpm", "dev", "--host", "0.0.0.0", "--strictPort"]
