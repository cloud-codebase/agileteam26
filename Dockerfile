# Retro Foil Fencing '84 Container
FROM node:20-alpine

# Set production environment
ENV NODE_ENV=production
ENV PORT=8080

WORKDIR /app

# Copy dependency specifications and install cleanly
COPY package*.json ./
RUN npm install --omit=dev

# Copy application code
COPY server.js ./
COPY public ./public

# Expose HTTP port 8080
EXPOSE 8080

# Run Express server
CMD ["npm", "start"]
