# Blog 前端发行包

`dsh-plugin-vis-0.2.0.tgz` 是 Blog 使用的可视化插件发行包，通过根目录 `package.json` 的 `file:vendor/...` 依赖安装。Docker 构建在 `npm ci` 前复制该目录中的发行包，不依赖 DSH 后端源码进入构建上下文。

SHA-256：`7569086614f33033275e512419d48b531cda50278abff902225dac13b319cd08`。

此包与 DSH 当前使用的 0.2.0 发行包逐字节一致，未修改插件源码。`tests/ai-visuals.test.mjs` 核验版本、锁文件完整性及两端制品一致性。升级时同步更新制品、依赖路径和锁文件；模型配置与凭据不放在这里。
