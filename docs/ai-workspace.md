# 博客与 DeepSeek Harness 并行服务：实现与验收

实现日期：2026-12-01。启动配置见 [AI 服务说明](../apps/ai-service/README.md)。

## 部署与模型边界

博客宠物组件只调用 Next.js 同源 `/api/ai/*`，Next.js 验证登录后转发至内网 DSH API；博客同时提供只读 MCP。AI 服务加载官方 DeepSeek Harness 0.2.1-rc.3 核心及插件，拥有自己的进程、数据目录、健康检查与部署镜像。两个服务可以分别升级、重启。

没有 iframe。`AI_SERVICE_URL` 是服务端内网 API origin，`AI_WORKSPACE_URL` 已废弃。DSH 自带前端保留为独立入口，未来可配置单独域名。

模型来自 Harness 的实时插件目录。前端获取 `GET /v1/models`，按会话调用原生 `sessionController.selectModel()`；后端调用原生 Agent 处理消息。没有固定厂商、固定模型名或另写一套模型 SDK。模型插件的安装、配置仍由 Harness 管理，前端刷新可用目录后选择。模型名称只出现在测试夹具与用户自己的配置中。

## 实现入口

- `components/ai/pet-element.mjs`：由 Next.js 构建并在浏览器加载的 Web Component，采用极简黑白单聊天界面；包含流式聊天、模型切换与折叠历史菜单。MCP 搜索与财务能力通过聊天调用，不提供功能 tabs。对话通过包依赖复用既有可视化插件的浏览器模块；引用链接使用安全 DOM 节点渲染。
- `app/api/ai/[...path]/route.ts` / `lib/ai-proxy.ts`：管理员核验、来源与路径约束、服务端签名、HTTP/SSE 转发及断开取消；浏览器不持有后端凭据。
- `app/api/ai/session/route.ts`：只返回同源接入状态，不再签发浏览器 token。
- `apps/ai-service/src/api.mjs`：内网 API、应用身份和归属校验、超时与限流，不开放 CORS。
- `apps/ai-service/src/composition.mjs`：仅在博客 preset 挂载 Blog/历史 MCP 和人设，保留原生默认 preset。
- `apps/ai-service/src/harness-adapter.mjs`：使用 Harness 的原生会话、模型目录、模型选择和流式事件。
- `apps/ai-service/src/messages.mjs`：区分真人输入与注入上下文，只返回可见文本，不返回工具载荷和推理块。
- `/api/knowledge/mcp`：`search_posts` / `read_post`，只返回已发布博文，使用参数化 SQL、只读事务和语句超时，无数据库迁移。
- 历史 MCP：`search_chats` / `read_chat`，按精确工作目录白名单授权；检索命中重新读取可见正文，避免暴露内部上下文。
- 财务插件 0.3.0 与可视化插件 0.2.0：继续复用原来的服务和浏览器模块，没有复制原桌面的财务数据。
- `docker-compose.yml`：可选 `ai` profile，与 Blog 并行部署；独立镜像、卷和内网网络，不公开 AI API。

首页仍处于概念图审查阶段，不挂载新入口，不覆盖现有花园改动；文章阅读和公式功能保持原有实现。

## 数据记录

开发前通过 `scripts/backup-database.ts` 完成只读一致性备份：

- 路径：`.backups/database/before-drafts-series-2026-12-01T14-59-49-021Z.json.gz`
- SHA-256：`10c6db9c47cdf5e06a1975a5a4e0425c8cd5b9ad89d0dbcd83a2c789eec4d8ae`
- `verified: true`，22 张表、197 行。

本地预览仅从该备份恢复到独立 PGlite 内存实例读取真实文章。12 份 Harness 历史会话经 SHA-256 校验复制到新的隔离 home，属于时间点快照。没有执行线上写入或迁移；备份、会话、认证材料都保存在 Git 忽略目录。

## 验收范围

11 项 AI 自动测试、定向类型检查和 ESLint 均通过。自动检查覆盖博客检索与 MCP、凭据签发和验证、访问隔离、动态模型目录、原生适配层调用、流式 API、历史白名单、内部消息过滤、导入校验、模型配置秘密隔离。`npm run ai:typecheck` 单独检查本次 AI 模块。

真实独立 Harness 进程已验证模型目录、按会话切换及恢复、博文 MCP 搜索、历史 MCP 搜索、财务插件列表。该实例现有插件提供 3 个模型；这是验收环境配置，不是产品代码限制。元数据位于 `.backups/ai-workspace/native-api-acceptance.json`。

首轮浏览器验收使用独立夹具页面加载博客自有组件，通过独立 API 发送真实问题、检索真实博文并收到流式回答；当时尚未验证完整 Next.js 博客。真实博客验收见下方 2026-12-02 记录。生产 OAuth 登录回调与生产部署尚未验证。

本机没有 Docker，因此不能宣称镜像构建或容器部署通过。全项目构建还受开始本任务前已有的 `components/public/garden/particle-field.ts` 类型错误影响；本次没有覆盖这些未提交的首页改动。此前 iframe 方案的截图和验收记录不作为本版证据。

原生聊天可视化、聚合搜索、财务空状态与 390×844 手机布局已在浏览器验证，Escape 关闭后焦点返回宠物。当前截图：`.backups/ai-workspace/screenshots/native-chat.jpg`、`native-mobile.jpg`。安装后的插件与最新构建 SHA-256 一致。

## 使用范围

当前是单所有者实例，只允许博客管理员访问共享历史和财务源。会话 API 另有归属校验，但不代表已经实现多租户模型运行环境。搜索采用中文分词/关键词和 Harness FTS；模型可改写查询、调用 MCP、综合带引用的回答，没有额外向量库。独立检索 API 仍返回 MCP 命中，当前前端统一从对话使用检索工具。

交付的是源码和独立部署配置，没有发布生产环境。接通时需配置服务端共享的 `AI_AUTH_SECRET`、独立只读 MCP token、模型插件、Blog 公网 origin 与 DSH 内网地址。具体命令和 API 列表见 AI 服务 README。


## 2026-12-01 界面重做

按用户要求移除多 tab、彩色面板与原 SVG 猫，改为黑白单聊天：顶部仅名称、历史、新建和关闭；模型选择收进输入框底部，助手正文直接排版，支持引用、列表、代码与表格。像素猫采用生成序列帧，播放参数和完整生成提示词见 `public/plugins/pet/README.md`。

本次开发前只读备份：`.backups/database/before-drafts-series-2026-12-01T15-43-27-042Z.json.gz`，SHA-256 `686fd878d9ea0fd0b042183f49cfad4c2d4f31d178abac0d9cf7ff5d08e8e567`，`verified: true`，22 表 / 197 行。本次预览从该备份载入独立 PGlite，不连接生产库写入。

已验证真实聊天检索、引用链接、Markdown 表格、原生模型切换、折叠历史、新对话、桌面与 390×844 手机布局、Escape 分级关闭与焦点返回。`ai:typecheck`、脚本语法检查通过。截图位于 `output/ai-chat/desktop-chat.jpg` 与 `output/ai-chat/mobile-chat.jpg`。这轮只修改界面、宠物资源及说明，后端并行部署结构保持原实现，尚未发布线上。

## 2026-12-02 真实博客页面聊天验收

本轮直接启动仓库中的 Next.js 14.2.18 博客，打开原有文章路由 `/zh/post/201a93ed-cd9b-40bf-9d2f-f32dd84a5865`，由博客布局中的 `PetEntry` 加载 `/plugins/ai-pet.js` 与像素猫序列帧。页面包含原博客导航、真实文章封面与标题、音乐入口，以及新增的像素宠物。点击宠物后，博客自己的 `/api/ai/session` 返回 200，聊天窗口显示 Harness 模型插件提供的模型目录。

在该页面实际发送：“请用博文检索找一下《AI 工作流中的五维权衡》，用两句话概括它，并附上原文链接。”独立 Harness 服务通过真实 `/api/knowledge/mcp` 检索和读取文章，接口返回 200；前端收到完成的回答，包含该文概括和相同文章 ID 的原文地址。本轮选择的模型为验收环境插件中的 MiniMax-M3，产品没有写死模型。

截图：`output/ai-chat/blog-real-chat.jpg`。运行与 HTTP 元数据：`.backups/blog-ai-e2e/runtime-evidence.json`、`.backups/blog-ai-e2e/http-evidence.json`。本地博客监听 `127.0.0.1:3012`，Harness API 独立监听 `127.0.0.1:8789`。

开发前备份：`.backups/database/before-drafts-series-2026-12-01T16-01-15-445Z.json.gz`，SHA-256 `07b5af1682a265dfc3e96e695a542521ab93af7b9f1289dc050dc3d8caf2c3c7`，`verified: true`，22 表 / 197 行。文章数据恢复至独立 PGlite 实例；实际 PostgreSQL 客户端确认 `default_transaction_read_only=on`，写语句被 SQLSTATE 25006 拒绝。测试登录只在未纳入 Git 的本地启动器中生成临时身份，经原有 NextAuth 会话读取和管理员检查进入 AI 接口；生产 OAuth 登录未纳入本轮测试。没有修改线上数据库或发布服务。

## 2026-12-02 样式与可视化能力优化

继续保持黑白单聊天，扩大桌面阅读区、压缩输入区占用，统一正文、引用、表格与图表的字级和间距。样式独立到 `public/plugins/ai-pet.css`；欢迎页提供两条可编辑的问题起点，直接引导博文关系图和数据比较。普通来源 URL 显示为可点击的简短链接。

`public/plugins/ai-visuals.js` 复用既有 `dsh-plugin-vis` 浏览器模块，不改写其 ECharts 渲染、Dagre 布局、HTML 清理或数据契约。适配层用灰阶主题变量替代简单去色滤镜，并提供图表类型说明、放大窗口、数据表／关系表、关闭后焦点恢复。生成中的围栏显示等待状态；无法渲染的图显示重新绘制入口。真实模型曾多输出一个末尾右括号，适配层只在删去这一个字符后仍通过原契约校验时接受；不补齐数值、不修复内部结构、不放宽未知字段、节点引用或长度限制。

真实博客中的验证结果：

- 从 MCP 检索并读取《AI 工作流中的五维权衡》，模型生成的关系图由真实插件渲染，原文链接保留。
- 在新对话中提供明确标注的演示输入（阅读 30、写作 45、整理 15 分钟），得到真实模型生成的柱状图；图表及展开的数据表数值一致。这些是验收示例，不是用户行为或业务指标。
- 桌面与 390×844 手机布局、图表放大、数据展开、Escape 返回及焦点恢复通过。手机端可见图表内存在实际 SVG，未显示 JSON 代码块。
- 11 项既有 AI 测试、2 项新增可视化格式回归测试、定向类型检查和脚本语法检查通过。首次受限环境的两组 HTTP 测试无法访问回环端口，在允许本机网络的环境重跑后通过。

截图：`output/ai-chat/visual-desktop.jpg`、`output/ai-chat/visual-mobile.jpg`。本轮开发前再次完成只读备份：`.backups/database/before-drafts-series-2026-12-01T16-15-06-505Z.json.gz`，SHA-256 `ecf6f3a9cf3baa7d26691c164ea1c2ff3a6d1a5dedbebfa09935c0307af07ef6`，`verified: true`，22 表 / 197 行。预览复用上一轮仍在运行的已核验独立只读快照；没有线上数据库写入、生产发布或首页改动。

## 2026-12-02 云端边界调整

小猫改为通过 Next.js 同源转发到 DSH 内网 API；浏览器不再持有服务端凭据。Compose 移除 AI API 公网 Traefik 路由，用独立 bridge 连接 Blog 与 DSH，并为双网络的 Blog 明确指定 Traefik 网络。

Blog/授权历史 MCP 和人设移动到 `personal-knowledge` preset，去掉全局挂载与默认 preset 覆盖。内部创建接口只接受受信任的博客 context，不接受客户端自定义 MCP 或 preset。模型继续由 DSH 插件目录提供。新增原生前端域名相关的可选启动参数，但未开放公网入口，也未改 DSH 源码。

验收：16 项自动测试通过，定向 TypeScript 和 ESLint 通过。真实 DSH 原生探针验证博客会话有 4 个 Blog/历史 MCP 工具，`standard` 默认会话和全局工具表均没有，默认会话的工具执行解析也不能取得它们。探针验证后已从体验实例移除。元数据：`.backups/ai-workspace/imported-home/blog-scope-verification.json`。

独立只读预览中的完整 Next.js → DSH → Blog MCP → SSE 链路通过：模型目录 200、匿名请求 401、创建 201、流式检索回答 200，并返回真实原文链接。浏览器重新打开小猫后成功读取该会话和模型目录。证据：`.backups/cloud-dsh/bff-verification.json`。本地服务继续运行；生产 OAuth、Docker 镜像构建与云端部署不在此次已验证范围。

开发前只读备份：`.backups/database/before-drafts-series-2026-12-02T08-11-08-478Z.json.gz`；SHA-256 `bb510d16fddfb196cbd3254bb7d6e61e05e956461afc41a035c3dea0de9eca7e`；`verified: true`，22 表 / 197 行。预览继续使用此前已核验的独立只读快照，无生产数据库写入。

## 2026-12-03 两端统一可视化插件发行包

Blog 新增 `dsh-plugin-vis` 的本地 `file:` 依赖，与 DSH 镜像使用同一个 `apps/ai-service/packages/dsh-plugin-vis-0.2.0.tgz`。聊天脚本与展示适配层分别迁入 `components/ai/pet-element.mjs` 和 `components/ai/visuals.mjs`；浏览器入口通过 `dsh-plugin-vis/browser` 导入，由 Next.js 生成懒加载代码块。删除旧的公共 JS 副本及手工维护的许可证文件，开发和构建前从安装包生成许可证。Blog 的黑白主题、放大窗口和数据展开仍保留在展示适配层，不修改 DSH 核心或插件源码。

Dockerfile 在 `npm ci` 前复制可视化发行包，构建上下文仅为此放行 AI 服务目录中的该类文件。依赖升级方式与两端重建步骤见 `apps/ai-service/README.md`。

本轮在独立 worktree `.backups/blog-vis-package-20261203`、分支 `codex/blog-vis-package-20261203` 完成，基于主干 `8a81018`，未触碰原工作区的首页改动。验证结果：

- 干净依赖安装、17 项 AI 测试、定向 TypeScript、完整 ESLint、完整 Next.js 生产构建通过，生成 181 个静态页面。
- 生产构建 ID 为 `wuCtVlXG9kZi6RJDVpb9X`，插件渲染器进入 Next.js 客户端代码块；不再加载旧的 `/plugins/ai-pet.js`、`/plugins/ai-visuals.js` 或 `/plugins/visuals/browser.js`。
- 在真实 Blog 文章页回放此前捕获的 DSH 原始文本响应，七天柱状图、七项数据表、放大窗口、Escape 返回和焦点恢复通过。普通卡片与放大窗口内均有插件生成的 SVG，保持黑白风格。此轮只回放已标明“模拟测试”的响应，不请求模型，不代表新增真实模型端到端验收。
- 安装包的 9 份许可证与构建生成文件逐字节一致。共享发行包 SHA-256 为 `7569086614f33033275e512419d48b531cda50278abff902225dac13b319cd08`。

验证边界：本机无 Docker，未执行镜像构建；隔离预览不配置 COS 凭据。只读快照恢复时未复制主键约束，导致 sitemap 查询出现分组依赖警告，生产构建仍成功；本轮不将 sitemap 或外部文章嵌入资源列入已验收范围。尚未提交或部署本轮改动。

开发前一致性只读备份：`.backups/database/before-drafts-series-2026-12-03T02-38-32-190Z.json.gz`，SHA-256 `4e35fc895619a1fa8e4df4e7ce672a314d4e5271a9b4b66187b4a8aff22bd625`，`verified: true`，22 表 / 203 行。预览从已校验备份恢复到独立内存数据库，确认 `default_transaction_read_only=on` 且写探针被拒绝；未写入生产数据库。运行记录位于 Git 忽略的 `.backups/vis-package-verification/`。
