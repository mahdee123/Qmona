# Qmona admin dashboard (Next.js standalone server, served under /admin).
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S qmona && adduser -S qmona -G qmona
COPY --from=build --chown=qmona:qmona /app/public ./public
COPY --from=build --chown=qmona:qmona /app/.next/standalone ./
COPY --from=build --chown=qmona:qmona /app/.next/static ./.next/static
USER qmona
EXPOSE 3000
CMD ["node", "server.js"]
