# 腾讯新闻去广告 Plus

修复旧版 `app2smile/qqnews` 匹配不到 `/gw/page/v4/event_detail` 的问题，并清理列表里的 `adList` / `ad_info` / `adIcon`（广告角标）。

## Loon

```
https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.plugin
```

## Surge

```
https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.sgmodule
```

## Quantumult X

重写（必加）：

```
https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.snippet
```

分流（推荐，拦广告域名）：

```
https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.list
```

### QX 怎么加（新手）

1. 打开 Quantumult X → 风车（右下角设置）
2. **MitM**：生成证书 → 用 Safari 安装 → 系统设置里「证书信任设置」打开信任 → 回到 QX 打开 MitM 开关
3. **重写**：打开「重写」总开关 → 「引用」→ 右上角加号 → 粘贴上面的 `.snippet` 链接 → 保存并启用
4. **分流**：打开「分流」→ 「引用」→ 加号 → 粘贴 `.list` 链接 → 策略选 **reject** → 保存并启用
5. 关掉旧的腾讯新闻去广告重写（如有）
6. 清腾讯新闻缓存或重装后再看；脚本日志里应有 `[qq-news-plus]`

> QX 对部分 App 的 HTTP/2 MitM 能力弱于 Loon；若脚本不生效，优先确认证书已信任、hostname 已包含。

## Script-Hub 转接头

需先安装 [Script-Hub](https://github.com/Script-Hub-Org/Script-Hub)。

- Loon → Surge：
```
http://script.hub/file/_start_/https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.plugin/_end_/qqnews-plus.sgmodule?type=loon-plugin&target=surge-module
```

- Loon → QX：
```
http://script.hub/file/_start_/https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.plugin/_end_/qqnews-plus.conf?type=loon-plugin&target=qx-rewrite
```

- Surge → Loon：
```
http://script.hub/file/_start_/https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.sgmodule/_end_/qqnews-plus.plugin?type=surge-module&target=loon-plugin
```

原生文件请优先用 jsDelivr 直链。

## 文件

- `qqnews-plus.plugin` — Loon
- `qqnews-plus.sgmodule` — Surge
- `qqnews-plus.snippet` — Quantumult X 重写
- `qqnews-plus.list` — Quantumult X 分流
- `qq-news-plus.js` — 共用脚本