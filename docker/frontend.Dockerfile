# syntax=docker/dockerfile:1.7
# Builds the React app and serves it with nginx, which also proxies /api and /socket.io.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/nest-common/package.json packages/nest-common/
COPY services/user-service/package.json services/user-service/
COPY services/patient-service/package.json services/patient-service/
COPY services/session-service/package.json services/session-service/
COPY services/device-service/package.json services/device-service/
COPY services/analysis-service/package.json services/analysis-service/
COPY services/alert-service/package.json services/alert-service/
COPY services/report-service/package.json services/report-service/
COPY services/payment-service/package.json services/payment-service/
COPY services/stripe-stub/package.json services/stripe-stub/
COPY services/api-gateway/package.json services/api-gateway/
COPY frontend/package.json frontend/
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund --workspace=frontend --include-workspace-root
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY frontend frontend
RUN npm run build -w @hypoxy/frontend

FROM nginx:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/nginx-proxy-headers.inc /etc/nginx/conf.d/proxy-headers.inc
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
