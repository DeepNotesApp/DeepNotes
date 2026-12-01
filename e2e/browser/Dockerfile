# The image and the library must be the same Playwright version
FROM mcr.microsoft.com/playwright:v1.55.0-noble

WORKDIR /pw
RUN npm install playwright@1.55.0

ENV NODE_PATH=/pw/node_modules
WORKDIR /e2e
