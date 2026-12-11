
# syntax=docker/dockerfile:1.7

FROM node:20-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --include=dev --no-audit --no-fund

# Verify Vite installation
RUN test -x node_modules/.bin/vite

COPY . .

RUN npm run build

# Production stage
FROM nginx:1.27-alpine

RUN apk add --no-cache gettext

COPY --from=builder /app/dist /usr/share/nginx/html

RUN rm -f /etc/nginx/conf.d/default.conf

COPY nginx.conf.template /etc/nginx/nginx.conf.template

COPY set-backend-url.envsh /docker-entrypoint.d/10-set-backend-url.envsh

RUN chmod +x /docker-entrypoint.d/10-set-backend-url.envsh

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]