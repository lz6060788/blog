# 将 ChatGPT 网页版连接到博客

`https://blog.theirises.cn/api/mcp` 同时接受两种凭据。Codex 继续使用原来的 `BLOG_MCP_API_TOKEN`，保留全部工具。ChatGPT 使用单独的 OAuth 客户端，通过博客管理员登录和授权获得限时访问令牌。这个实现面向个人博客的一个预注册客户端，不开放动态注册。

## 部署准备

1. 确认现有 GitHub 或 Google 登录可用，`ADMIN_EMAIL` 对应的管理员已经登录过。保留已有 NextAuth 配置、GitHub 和 Google 的回调地址以及 Codex Token。
2. 在获准迁移的环境中先按 [迁移说明](../drizzle/README.md) 做只读备份，记录 `verified: true`、路径和 SHA-256。核对迁移历史和待执行 SQL。`0006_mcp_oauth_grants.sql` 只新增授权表、唯一约束和用户外键。共享数据库需得到明确授权后再运行 `npm run db:migrate`。容器默认不迁移，勿长期启用 `BLOG_RUN_MIGRATIONS`。
3. 在部署环境的密钥管理器中生成独立随机密钥，例如用 `openssl rand -hex 32`。不要复用管理员登录密钥、Codex Token、GitHub 或 Google 凭据。将密钥直接保存到服务端和 ChatGPT 的客户端密钥字段，不要贴到聊天或提交到 Git。
4. 配置下面的服务端环境变量，重新部署或重启对应服务。示例里的密钥留空，实际启用时必须填入。

```dotenv
BLOG_PUBLIC_URL=https://blog.theirises.cn
NEXTAUTH_URL=https://blog.theirises.cn
BLOG_MCP_OAUTH_CLIENT_ID=irises-chatgpt
BLOG_MCP_OAUTH_CLIENT_SECRET=
BLOG_MCP_OAUTH_REDIRECT_URI=https://chatgpt.com/connector_platform_oauth_redirect
```

`BLOG_PUBLIC_URL` 必须是 HTTPS 源地址，不带尾斜杠、路径和查询参数。客户端 ID 长 1～128 字符，密钥长 32～256 字符，均只允许英文字母、数字和 `._~-`。未设置有效客户端时发现接口返回 404，固定 Token 仍可用。

默认支持 OAuth 响应的签发方标识 `iss`，回调地址留空时使用上面的固定地址。先在 ChatGPT 里重试元数据发现，再核对页面上的完整回调地址。如果页面仍显示 `https://chatgpt.com/connector/oauth/{callback_id}`，用复制按钮取得完整值，将其填入 `BLOG_MCP_OAUTH_REDIRECT_URI`，重启并重新发现。此模式只接受该专属回调。不要使用通配符。

反向代理须将 `/.well-known/`、`/oauth/` 和 `/api/mcp` 原样转发给博客，保留 `Authorization`、`WWW-Authenticate`、Cookie 及外部 HTTPS 主机信息。禁止缓存授权响应、记录令牌或记录包含授权码的完整跳转地址。

## ChatGPT 表单

| 字段 | 填写内容 |
| --- | --- |
| 服务器 URL | `https://blog.theirises.cn/api/mcp` |
| 身份验证 | OAuth |
| 注册方法 | 用户自定义 OAuth 客户端 |
| 客户端 ID | `irises-chatgpt`，与服务端完全一致 |
| 客户端密钥 | 上一步为 ChatGPT 单独生成的密钥 |
| Token 端点身份验证方法 | `client_secret_basic` |
| 默认授权范围 | `blog:read blog:write blog:upload`，以空格分隔 |

创建并安装插件，在连接时通过博客现有登录页登录，在授权页只勾选需要的权限。仅检索时只需 `blog:read`。如需发布，把 `blog:publish` 也加入请求范围，重新连接并在博客授权页明确勾选。发布和撤回工具仍要求 `confirm: true`。权限调整后刷新插件工具列表。

| 权限 | 可用操作 |
| --- | --- |
| `blog:read` | 读取文章、草稿、预览、分类与系列 |
| `blog:write` + `blog:read` | 新增分类、系列，创建和编辑独立草稿及修订稿 |
| `blog:upload` | 上传文件到 COS。设置草稿封面还需要 `blog:read` |
| `blog:publish` + `blog:read` | 发布和撤回。直接修改线上文章封面还需要 `blog:upload` |

## 验收与撤销

- 不带认证访问 `/api/mcp` 应返回 401，`WWW-Authenticate` 包含 `resource_metadata`。`/.well-known/oauth-protected-resource/api/mcp` 及其根路径兼容地址应返回 JSON，`resource` 必须是上面完整的 MCP URL。`/.well-known/oauth-authorization-server` 应声明 `S256`、授权端点、令牌端点和撤销端点。
- 先用只读授权在 ChatGPT 调用 `get_blog_context`，核对工具列表不含写入工具。再验证已有 Codex 连接仍能列出全部工具。不要为验收向线上写入测试内容。
- 授权请求使用 `response_type=code` 和 PKCE S256。授权与换取令牌时 `resource` 必须等于完整的 MCP URL。`POST /oauth/token` 和 `POST /oauth/revoke` 使用 HTTP Basic 客户端认证及表单编码。授权码 2 分钟内有效且只能使用一次，换取令牌时需原始 `redirect_uri` 和 `code_verifier`。
- 访问令牌最多有效 1 小时。刷新时提交 `grant_type=refresh_token`、最新的 `refresh_token` 和 `resource`，省略 `scope` 或保持已授权范围。刷新会替换访问和刷新令牌。整次授权最多 30 天，到期须重新登录授权。
- 撤销时客户端向 `/oauth/revoke` 提交 `token`，使用当前访问令牌或刷新令牌均会使这一对令牌失效。如需立即使全部 ChatGPT 授权失效，轮换 OAuth 客户端密钥并重启所有实例，更新 ChatGPT 配置后重新连接。单纯退出博客不会撤销授权。不要恢复旧密钥。单独更换 OAuth 密钥不会影响 Codex。
- `invalid_client` 通常与客户端 ID、密钥或 Basic 认证不一致有关。`invalid_target` 请核对 `resource` 和外网地址。`invalid_grant` 请检查授权码有效期、回调地址、PKCE 和是否重复刷新。发现接口 404 时先核对服务端配置和反向代理规则。

本地协议测试使用内存 PostgreSQL 及测试账号，无需任何真实登录凭据。运行 `node --import tsx --test tests/mcp-oauth.test.ts`。

参考 [OpenAI 的 OAuth 接入说明](https://developers.openai.com/plugins/build/auth) 和 [MCP 授权规范](https://modelcontextprotocol.io/specification/latest/basic/authorization)。
