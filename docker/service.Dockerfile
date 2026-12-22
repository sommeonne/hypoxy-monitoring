# syntax=docker/dockerfile:1.7
# One image recipe for every Nest service. Build from the repository root:
#   docker build -f docker/service.Dockerfile --build-arg SERVICE=user-service .

FROM node:22-alpine AS deps
WORKDIR /app
# Only the manifests: this layer is shared by all services and cached until a manifest changes.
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

FROM deps AS build
# Before ARG SERVICE, so this install is one cached layer for all services.
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts --no-audit --no-fund
COPY tsconfig.base.json ./
COPY packages packages
ARG SERVICE
COPY services/${SERVICE} services/${SERVICE}
RUN npm run build -w @hypoxy/contracts -w @hypoxy/nest-common \
 && npm run build -w services/${SERVICE}

FROM deps AS runtime
ARG SERVICE
ENV NODE_ENV=production
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund --workspace=services/${SERVICE}
COPY --from=build /app/packages/contracts/dist packages/contracts/dist
COPY --from=build /app/packages/nest-common/dist packages/nest-common/dist
COPY --from=build /app/services/${SERVICE}/dist services/${SERVICE}/dist
# A named volume on /data takes this owner. Only the Stripe stub uses it.
RUN mkdir -p /data && chown node:node /data
WORKDIR /app/services/${SERVICE}
USER node
CMD ["node", "dist/main.js"]
