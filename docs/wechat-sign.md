# 微信 JS-SDK 公共签名接口

各应用直接向 `https://blog.theirises.cn/api/wechat/sign` 提交当前页面 URL。博客用同一个公众号的凭据获取票据并签名。应用将结果交给 `wx.config`，自行设置分享文案和图片。请求走博客现有的 HTTPS 入口，无需 Traefik 路径改写、服务间令牌或额外签名进程。

## 部署与接入

1. 在公众号后台核对网页分享权限，将使用 JS-SDK 的页面域名加入 JS 接口安全域名。浮舟使用 `static.theirises.cn`。将博客访问微信时的公网出口 IP 加入白名单。参见[微信 JS-SDK 说明](https://developers.weixin.qq.com/doc/service/guide/h5/jssdk.html)。
2. 仅在博客运行环境设置 `WECHAT_APP_ID` 和 `WECHAT_APP_SECRET`。本仓库 Compose 从未跟踪的 `.env.production` 加载变量。凭据不能写入前端、静态资源或镜像。签名功能无需数据库迁移。
3. 确认博客现有 HTTPS 入口直接接受 OPTIONS 和 POST，避免登录拦截、重定向和 CDN 缓存。若服务器仍运行旧版，先核对旧规则的归属，取消该接口的公网排除规则。新前端验证通过后再停用旧的浮舟专用路径转发。
4. 浮舟构建使用 `VITE_WECHAT_SIGN_URL=https://blog.theirises.cn/api/wechat/sign`。如站点使用 CSP，请在现有 `connect-src` 列表中允许 `https://blog.theirises.cn`。

## 接入其他应用

博客从 `WECHAT_SIGN_ALLOWED_PAGES` 读取英文逗号分隔的完整 HTTPS 页面地址。留空时仅允许浮舟首页和 `index.html`。非空配置替换默认列表，保留浮舟时须同时列出这两个地址。以下示例的第三项需替换成实际页面。更新后重新加载博客运行环境。

```dotenv
WECHAT_SIGN_ALLOWED_PAGES=https://static.theirises.cn/life-is-like-a-boat/,https://static.theirises.cn/life-is-like-a-boat/index.html,https://another.example/share
```

页面按路径精确匹配，尾斜杠有区别。配置中不能包含通配符、登录凭据、查询串或片段。浏览器可跨域提交 JSON，无需 Cookie 或鉴权头。接口按页面列表推导允许的来源，要求 Origin 与被签页面同源。没有 Origin 的服务端请求也必须命中页面白名单。

## 接口验证

客户端提交 `window.location.href.split('#')[0]`，保留查询参数的原始顺序、大小写和编码。JSON 请求体上限为 8 KiB。

```sh
curl -i -X OPTIONS 'https://blog.theirises.cn/api/wechat/sign' \
  -H 'Origin: https://static.theirises.cn' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type'

curl -i 'https://blog.theirises.cn/api/wechat/sign' \
  -H 'Origin: https://static.theirises.cn' \
  -H 'Content-Type: application/json' \
  --data '{"url":"https://static.theirises.cn/life-is-like-a-boat/?from=timeline&isappinstalled=0"}'
```

预检应返回 204，签名成功应返回 200，两者均应返回 `Access-Control-Allow-Origin: https://static.theirises.cn` 和 `Cache-Control: no-store`。JSON 顶层仅有 `appId`、`timestamp`（Unix 秒数）、`nonceStr` 和 `signature`（40 位小写十六进制）。把 Origin 换成未授权域名或将 url 换成未授权路径应返回 403。最后在微信内分别打开首页和带参数的链接，检查朋友圈及好友分享预览。

| HTTP 状态 | 排查方向 |
| --- | --- |
| 400 / 413 / 415 | 核对 JSON 的 `url` 字段、请求体大小及 Content-Type |
| 403 | 核对 Origin、页面地址、尾斜杠和是否去除了片段 |
| 404 或返回 HTML | 确认构建产物中的地址指向博客，核对博客版本和公网路由 |
| 502 | 获取微信凭据失败，检查网络、公众号凭据和出口 IP，服务端日志只记录失败阶段及可用的微信数字错误码 |
| 503 | 公众号凭据缺失，或微信请求失败后仍在 5 秒冷却期内 |

服务按微信返回的有效期在单个进程内缓存 `access_token` 与 `jsapi_ticket`，合并同时发生的刷新。重启后首次请求会重新获取凭据。多实例部署时建议将此路由转发到同一实例，并在网关限制请求频率。避免记录请求正文或包含 `access_token` 的微信请求地址。
