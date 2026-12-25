# The whole of PixelVolt in one container: the server, the finished app and version 2.0 behind the sign-in.
FROM node:22-slim AS build
WORKDIR /src
RUN corepack enable
# The browser and the test MongoDB are only for tests
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 MONGOMS_DISABLE_POSTINSTALL=1 CI=1
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build && pnpm --filter @pixelvolt/api deploy --prod --legacy /out

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=4000 WEB_DIR=/app/web V2_DIR=/app/v2
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/package.json ./package.json
COPY --from=build /src/apps/api/dist ./dist
COPY --from=build /src/apps/web/dist ./web
COPY --from=build /src/v2 ./v2
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=4s --start-period=20s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "dist/server.js"]
