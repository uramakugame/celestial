FROM node:26-bookworm-slim
WORKDIR /app

# The server uses only Node built-ins and serves public/ directly.
COPY package.json server.js rooms.js match.js ./
COPY public/ ./public/

ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "server.js"]
