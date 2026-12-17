FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache python3 make g++
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN npx prisma generate
RUN npm run build

EXPOSE 3001
# Apply pending migrations against runtime DATABASE_URL, then start the API.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
