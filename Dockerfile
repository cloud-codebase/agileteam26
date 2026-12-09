FROM node:20-alpine

WORKDIR /app

# Copy dependency specifications
COPY package.json ./

# Install production dependencies
RUN npm install --omit=dev

# Copy application source code
COPY . .

# Cloud Run container environment
ENV PORT=8080
ENV NODE_ENV=production

EXPOSE 8080

CMD ["node", "server.js"]
