# Granit - Dockerfile
FROM node:20-bullseye

WORKDIR /app

# Install only production deps for server runtime
COPY package*.json ./
RUN npm ci --omit=dev

# Copy source
COPY . .

# Environment
ENV PORT=3000
EXPOSE 3000

# Start server
CMD ["node", "server.js"]
