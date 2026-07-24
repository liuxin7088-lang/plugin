# Loon plugins

腾讯新闻去广告增强版（修复原 `app2smile/qqnews.plugin` 不匹配 `/gw/page/v4/event_detail`）。

## 文件

| 文件 | 说明 |
|------|------|
| `qqnews-plus.plugin` | Loon 插件 |
| `qq-news-plus.js` | 去广告脚本 |

## Loon 安装

插件 URL：

```text
https://raw.githubusercontent.com/liuxin7088-lang/plugin/main/qqnews-plus.plugin
```

1. Loon → 插件 → `+` → 粘贴上面 URL → 安装  
2. **关闭** 原来的 `qqnews.plugin`，避免双脚本冲突  
3. 确认 MitM 已开启，并信任 Loon 证书  
4. 刷信息流 / 进专题后，脚本日志应出现 `[qq-news-plus]`

> 开屏广告若仍有缓存，需要删除 App 后重装更稳。

## 也可放到 iCloud

| 文件 | 路径 |
|------|------|
| `qqnews-plus.plugin` | `iCloud/Loon/Plugins/` |
| `qq-news-plus.js` | `iCloud/Loon/Script/` |

然后在 Loon 插件里用文件名 `qqnews-plus.plugin` 安装。
