# The image and the library must be the same Playwright version
FROM mcr.microsoft.com/playwright:v1.55.0-noble

WORKDIR /pw
# libsodium and msgpackr: the screenshot scenes are encrypted like a copy
# (scene.js). Same versions as the app's lockfile.
RUN npm install playwright@1.55.0 libsodium-wrappers-sumo@0.7.13 msgpackr@1.12.1

ENV NODE_PATH=/pw/node_modules
WORKDIR /e2e
