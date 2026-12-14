# Hosted snipe worker. Build from the repo root: docker build -f worker/Dockerfile .
# Run exactly one replica: two workers would race on Claim counts.
FROM oven/bun:1
WORKDIR /app
# Bun migrates pnpm-lock.yaml, so the image gets the versions pnpm pinned.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN bun install --production --ignore-scripts --frozen-lockfile
COPY tsconfig.json ./
COPY src ./src
COPY worker ./worker
USER bun
CMD ["bun", "worker/src/main.ts"]
