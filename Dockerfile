FROM node:26-bookworm-slim
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server.js rooms.js match.js realtime.js room-store.js ./
COPY public/ ./public/

ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "server.js"]
