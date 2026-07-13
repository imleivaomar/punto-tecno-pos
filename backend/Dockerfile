FROM node:20-bookworm-slim

RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma

RUN npm install

COPY . .

RUN npx prisma generate
RUN npm run build

EXPOSE 4000

CMD ["sh", "-c", "npx prisma db execute --schema prisma/schema.prisma --file prisma/migrate-roles.sql && npx prisma db push --skip-generate --accept-data-loss && npm run seed && npm start"]
