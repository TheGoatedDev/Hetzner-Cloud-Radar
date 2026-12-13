# Hosted snipe worker. Build from the repo root: docker build -f worker/Dockerfile .
# Run exactly one replica: two workers would race on Claim counts.
FROM oven/bun:1
WORKDIR /app
COPY package.json ./
RUN bun install --production --ignore-scripts
COPY tsconfig.json ./
COPY src ./src
COPY worker ./worker
USER bun
CMD ["bun", "worker/src/main.ts"]
