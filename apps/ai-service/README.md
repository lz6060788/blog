# Blog 与 DeepSeek Harness 并行部署

Blog 承担文章、登录、小猫入口和 Next.js 转发；DSH 是可供多个应用接入的独立运行时。我们开发的是插件与启动配置，使用官方 `@deepseek-ai/dsh@0.2.1-rc.3`，不 fork 或修改 DSH 源码。

```mermaid
flowchart LR
  Cat[Blog 小猫] -->|同源 /api/ai/*| Next[Blog / Next.js]
  Next -->|内网 HTTP + SSE| API[DSH 接入插件 :8787]
  API -->|博客 preset| DSH[官方 DSH 运行时]
  DSH --> Models[可替换模型插件]
  DSH -->|仅博客 preset| MCP[Blog 只读 MCP]
  MCP --> Next
  Other[其他应用 / 原生 Web 前端] -->|各自的 preset| DSH
```

## 按会话装配能力

`src/composition.mjs` 把 Blog MCP、授权历史 MCP 和博客人设放进 `personal-knowledge` preset 的 `plugins` 子树，不再全局安装这些客户端，也不改变 DSH 的默认 preset。原生前端保留自己的默认值，需要博客能力时可主动选择“小栖 · 博客知识助手”。

```js
// Blog 接入插件验证服务端签名后：
ctx.sessionController.create({ cwd, agentPreset: 'personal-knowledge' })
// 其他入口按自身权限选择 preset；省略则使用 DSH 原本的默认值：
ctx.sessionController.create({ cwd })
```

浏览器提交空创建请求，Next.js 添加 `{context:'blog'}`；内部 API 映射到固定 preset，并校验签名中的 `app` / `preset`。浏览器不能提交任意 preset、MCP 地址、密钥或插件配置。其他应用应有自己的鉴权入口与 preset，不复用 Blog 管理员凭据。

MCP 的 URL / headers 负责连接与鉴权，不会自动决定哪些聊天获得工具。工具可见性由 DSH preset 作用域控制；同一 preset 可以共享连接，不要求每个聊天新建 TCP 连接。会话开始后保持 preset 固定，需要另一组能力时新建会话。旧会话中已经出现的内容不会因移除工具而消失。

原生工作台属于此实例所有者的管理入口，可管理配置和会话。preset 隔离不等于恶意代码沙箱或多租户隔离；不互信用户需要独立实例与凭据。

## 模型与插件

模型目录来自 `sessionController.modelCatalog()`，按会话切换使用原生 `selectModel()`，不内置模型 SDK 或固定模型名称。

- 自有接入插件 `dsh-plugin-personal-knowledge` 0.2.0：API、会话归属、只读历史 MCP。
- 财务追踪 0.3.0：保留原服务和工具；其安装范围仍由 DSH profile 管理。
- 可视化 0.2.0：DSH 离线安装 `packages/dsh-plugin-vis-0.2.0.tgz`；Blog 的 npm `file:` 依赖指向根目录 `vendor/dsh-plugin-vis-0.2.0.tgz`，两份制品逐字节一致。Blog 通过 `dsh-plugin-vis/browser` 导入浏览器入口，由 Next.js 懒加载并使用插件原生样式。

### 可视化插件的统一版本

两端使用同一版本的发行包，分别保存在各自的构建目录。Blog 不再提交或加载 `public/plugins/visuals/browser.js` 静态副本；`components/ai/pet-entry.tsx` 在浏览器挂载聊天组件，`components/ai/visuals.mjs` 从已安装的包导入原生渲染器，不修改插件的图表、布局、校验和 HTML 清理实现。

Blog 的 `npm ci` 从 `vendor/` 的 `.tgz` 安装，无需先发布到 npm。Docker 构建在执行 `npm ci` 前复制该发行包；根 `.dockerignore` 排除整个 AI 服务目录及环境变量文件。`npm run dev` / `npm run build` 自动从已安装的包生成 `/plugins/ai-licenses/` 下的依赖许可证，生成文件不入 Git。

升级时同步替换两端发行包，更新根 `package.json` 的 `file:vendor/` 依赖、锁文件及 DSH Dockerfile 的 `AI_VIS_PACKAGE`，并更新根 `vendor/README.md` 和本目录 `packages/README.md` 校验值。运行 `npm run ai:test` 会检查两端制品内容、版本和锁文件完整性；通过后分别重建两个服务。更新 DSH 插件不会自动更新已发布的 Blog 前端。

`AI_MODEL_SOURCE_HOME` 是可选本机配置导入，云端可直接在独立 `DSH_HOME` 管理模型插件。启动器保留 `profiles/web/cordis.patch.yml` 用户设置，不修改原桌面 home。

## Next.js 转发

浏览器只请求 `/api/ai/v1/*`，使用 Blog 同源登录 Cookie。Next.js 校验管理员身份、来源、允许路径和请求大小，再签发短期服务端凭据访问 DSH。Cookie、客户端 Authorization 和任意转发头不会传给 DSH，内部凭据不返回浏览器。SSE 流透传，断开会取消上游，最长 5 分钟。

`/api/ai/session` 只返回 `{ready:true,apiUrl:'/api/ai'}`。内部 API 禁止浏览器 CORS 接入。当前私有历史与财务能力仅允许 `ADMIN_EMAIL` 对应的博客管理员使用。

Blog 环境：

```dotenv
AI_SERVICE_URL=http://ai:8787
AI_AUTH_SECRET=两端相同的至少32字符随机签名密钥
BLOG_KNOWLEDGE_TOKEN=两端相同的独立只读MCP密钥
BLOG_PUBLIC_URL=https://your-blog.example.com
```

`AI_SERVICE_URL` 仅供服务端使用，支持回环、Compose `ai` / `dsh`、私网 IPv4、Kubernetes `.svc.cluster.local`；跨公网需 HTTPS。`BLOG_PUBLIC_URL` 是实际访问的 Blog origin，用于写请求的 Origin 校验。

## 云端并行部署

Compose 的 `ai` profile 启动独立镜像、进程、健康检查和持久化卷。两个服务加入 `ai-backend` 网络。DSH 无主机端口映射、`traefik.enable=false`，不加入公网 Traefik 网络。bridge 保留调用模型 API 所需的出网；访问控制仍由签名和 MCP token 执行。

根目录 `.env.ai.production`：

```dotenv
AI_AUTH_SECRET=与博客相同的专用签名密钥
AI_HISTORY_WORKSPACES=["/data/harness/workspace"]
BLOG_KNOWLEDGE_TOKEN=与博客相同的独立只读MCP密钥
```

Compose 配置 `BLOG_KNOWLEDGE_URL=http://blog:3000/api/knowledge/mcp`，无需为 MCP 新增公网域名。它使用独立只读 token，不复用创作 MCP 写入密钥。

```sh
docker compose --profile ai build blog ai
docker compose --profile ai up -d blog ai
```

两个既有插件包位于 `packages/`，自有插件在镜像构建时打包，三个插件由 `setup.mjs` 离线安装到独立 profile；DSH 核心从官方 npm 安装。镜像构建和云端网络需要在具有 Docker 的目标环境验收。

从早期浏览器直连版本迁移时，先更新 DSH 插件及启动配置，再更新 Blog，移除旧 `blog-ai` Traefik 路由。`AI_ALLOWED_ORIGINS` / `AI_SERVICE_DOMAIN` 已不使用，旧浏览器 JWT 将被拒绝。保持 `DSH_HOME` 与签名密钥可保留会话归属；已保存的上下文不自动清理。

## 未来开放原生前端

DSH 原生 UI 使用自己的 Web 端口（默认 3008），包括其 HTTP/API/WebSocket。未来 `dsh.example.com` 代理此端口，Blog 内部 API 的 8787 仍不公开。

```dotenv
HARNESS_INTERNAL_PORT=3008
HARNESS_WEB_HOST=具体容器或主机内网接口IP
HARNESS_WEB_PUBLIC_URL=https://dsh.example.com/
```

启动器把这些映射到原生 `--host`、`--public-url`、`--trusted-host`。固定版本要求具体接口 IP，拒绝 `0.0.0.0`；留空则仅回环。当前 Compose 未启用此入口，未来需把代理接到该监听网络，为全部 UI/API/WebSocket 路径配置 HTTPS 和登录访问控制，保留 DSH 自身进程凭据校验。`trusted-host` 是浏览器来源信任，不能代替登录。代理需支持 WebSocket Upgrade 和长连接。该入口是所有者工作台，不是匿名公共聊天页。

## 本机启动与验证

Node >=22.19，推荐 Node 24。复制 `.env.example`，设置独立 home、三个插件包路径与密钥。Windows 可使用 `DSH_INSTALL_DIR`，服务器使用官方 CLI 的 `DSH_CLI_JS`。

```sh
npm ci
npm test
npm pack
node --env-file=.env setup.mjs
node --env-file=.env launch.mjs
```

默认 API `127.0.0.1:8787`、原生 UI `127.0.0.1:3008`、历史 MCP `127.0.0.1:4319`。Blog 配置相应内网 API 地址。根仓库运行 `npm run ai:test` / `npm run ai:typecheck`。

`test/native-scope-probe.mjs` 是手动集成探针，仅在隔离测试 home 临时挂载，创建博客/默认两个空会话，验证真实工具表与执行解析，不调用模型或输出凭据；完成后移除，不安装到生产 profile。

## 内部 API

| API | 用途 |
| --- | --- |
| `GET /healthz` | 最小存活检查 |
| `GET /v1/models` | 实时模型目录 |
| `GET/POST /v1/sessions` | 列出归属会话 / 以 `{context:"blog"}` 创建 |
| `GET /v1/sessions/:id` | 用户/助手可见正文 |
| `PUT /v1/sessions/:id/model` | 原生模型切换 |
| `POST /v1/sessions/:id/messages` | SSE 回答 |
| `POST /v1/sessions/:id/cancel` | 停止生成 |
| `POST /v1/search` | 博文/授权历史检索 |
| `GET/POST /v1/finance` | 原财务插件限定操作 |

除健康检查外均需服务端签名。归属校验不允许 Blog API 读取原生 UI 或其他应用未登记的会话。历史检索另按精确 workspace 白名单授权，不返回推理、工具载荷和内部上下文。文章 MCP 只读取已发布文章，无数据迁移或写入。
