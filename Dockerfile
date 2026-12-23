# Stage 1: build
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN npm ci --no-audit --no-fund
COPY packages packages
RUN npm run build

# Stage 2: final image. The server is a single file, without node_modules.
FROM node:22-bookworm-slim
ENV NODE_ENV=production DATA_DIR=/data WEB_DIR=/app/web PORT=8080
WORKDIR /app
COPY --from=build /app/packages/server/dist ./
COPY --from=build /app/packages/client/dist ./web
RUN echo '{"type":"module"}' > package.json \
 && printf '#!/bin/sh\nexec node /app/cli.js "$@"\n' > /usr/local/bin/mandat && chmod +x /usr/local/bin/mandat \
 && mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=120s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# The whole world fits in a few hundred megabytes. No graphics card is involved: browsers do the drawing.
CMD ["node", "--max-old-space-size=768", "index.js"]
