FROM node:24-bookworm-slim
# Debian 默认源在本机实测约 19 KB/s，镜像构建会长时间卡住；改用与根 Dockerfile 一致的国内镜像。
RUN sed -i 's|deb.debian.org|mirrors.ustc.edu.cn|g; s|security.debian.org|mirrors.ustc.edu.cn|g' /etc/apt/sources.list.d/debian.sources
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git python3 make g++ && rm -rf /var/lib/apt/lists/*
RUN npm install --global pnpm@10.14.0 && npm install --prefix /opt/harness @deepseek-ai/dsh@0.2.1-rc.3
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm pack && mkdir -p /app/packages && cp dsh-plugin-personal-knowledge-*.tgz /app/packages/knowledge.tgz
ENV DSH_CLI_JS=/opt/harness/node_modules/@deepseek-ai/dsh/lib/bin.js
ENV DSH_HOME=/data/harness AI_API_HOST=0.0.0.0 AI_API_PORT=8787
ENV AI_KNOWLEDGE_PACKAGE=/app/packages/knowledge.tgz
ENV AI_FINANCE_PACKAGE=/app/packages/dsh-plugin-earnings-tracking-0.3.0.tgz
ENV AI_VIS_PACKAGE=/app/packages/dsh-plugin-vis-0.2.0.tgz
EXPOSE 8787
VOLUME ["/data/harness"]
CMD ["node", "container-start.mjs"]
