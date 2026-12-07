# syntax=docker/dockerfile:1
# arena-runner build TỪ REPO NÀY (pe-usth): chấm bài Arena (/grade) + Bàn thí nghiệm /ide (job kind "script").
# Context là THƯ MỤC src/arena (không gửi node_modules hay .env của repo vào docker):
#   docker build -f docker/arena-runner/Dockerfile -t pe-3d-arena-runner:latest src/arena
# Tên image giữ "pe-3d-arena-runner" để docker-compose trên VM Azure (PE-3d/deploy/azure-runner) dùng thẳng.
# Giao thức /grade không đổi, nên backend PE-3d gọi cùng máy chấm vẫn chạy như cũ.
# Chỉ biên dịch src/arena/runner + src/arena/grader (chỉ import module dựng sẵn của Node): không Nest, không Prisma.

FROM node:22-bookworm-slim AS build
WORKDIR /b
RUN npm install --no-save --no-package-lock typescript@5.9.3 @types/node@24.13.3
COPY grader ./src/arena/grader
COPY runner ./src/arena/runner
RUN find src -name '*.spec.ts' -delete \
 && npx tsc --outDir dist --rootDir src --module commonjs --target es2022 --moduleResolution node \
      --esModuleInterop --skipLibCheck --types node src/arena/runner/main.ts

FROM docker:27-cli AS docker-cli
FROM node:22-bookworm-slim AS arena-runner
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker
WORKDIR /app
COPY --from=build /b/dist/arena ./dist/arena
ENV ARENA_RUNNER_PORT=5200
EXPOSE 5200
HEALTHCHECK --interval=15s --timeout=8s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:5200/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/arena/runner/main.js"]
