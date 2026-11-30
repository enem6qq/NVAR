FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx next build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NVAR_DATA_DIR=/data PORT=3000
COPY --from=build /app ./
VOLUME /data
EXPOSE 3000
CMD ["npx", "next", "start"]
