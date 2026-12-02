FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
COPY Backend/package*.json ./
COPY Backend/prisma ./prisma
RUN npm ci
COPY Backend/tsconfig.json ./
COPY Backend/src ./src
RUN npm run build

FROM base AS runtime
ENV NODE_ENV=production PORT=3000 UPLOAD_DIRECTORY=/app/upload
COPY --from=build --chown=node:node /app /app
COPY --chown=node:node Backend/upload /app/upload
COPY --chown=node:node Backend/scripts /app/scripts
USER node
EXPOSE 3000
CMD ["npm", "start"]
