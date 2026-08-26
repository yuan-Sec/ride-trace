FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY migrations ./migrations
COPY src ./src
RUN mkdir -p /app/data/uploads && chown -R node:node /app

USER node
EXPOSE 3000
CMD ["node", "src/index.js"]
