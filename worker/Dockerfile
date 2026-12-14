# Hosted snipe worker. Build from the repo root: docker build -f worker/Dockerfile .
# Run exactly one replica: two workers would race on Claim counts.
FROM node:24-slim
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts
COPY tsconfig.json ./
COPY src ./src
COPY worker ./worker
USER node
CMD ["node", "--import", "tsx", "worker/src/main.ts"]
