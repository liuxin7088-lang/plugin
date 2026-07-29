# 腾讯新闻去广告 Plus

修复旧版 `app2smile/qqnews` 匹配不到 `/gw/page/v4/event_detail` 的问题，并清理列表里的 `adList` / `ad_info` / `adIcon`（广告角标）。

## Loon 安装（推荐 jsDelivr）

```
https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.plugin
```

## Surge 安装（推荐 jsDelivr）

```
https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.sgmodule
```

Surge：模块 → 安装新模块 → 粘贴链接。需开启 MitM，并信任证书。hostname：`news.ssp.qq.com`, `r.inews.qq.com`。

## Script-Hub 转接头

需先在客户端安装 [Script-Hub](https://github.com/Script-Hub-Org/Script-Hub) 模块/插件，再订阅下方链接。

### 以 Loon 插件为源

- → Surge：
```
http://script.hub/file/_start_/https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.plugin/_end_/qqnews-plus.sgmodule?type=loon-plugin&target=surge-module
```

- → Shadowrocket：
```
http://script.hub/file/_start_/https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.plugin/_end_/qqnews-plus.conf?type=loon-plugin&target=qx-rewrite
```

- → Stash：
```
http://script.hub/file/_start_/https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.plugin/_end_/qqnews-plus.stoverride?type=loon-plugin&target=stash-overlay
```

### 以 Surge 模块为源

- → Loon：
```
http://script.hub/file/_start_/https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.sgmodule/_end_/qqnews-plus.plugin?type=surge-module&target=loon-plugin
```

- → Stash：
```
http://script.hub/file/_start_/https://cdn.jsdelivr.net/gh/liuxin7088-lang/plugin@main/qqnews-plus.sgmodule/_end_/qqnews-plus.stoverride?type=surge-module&target=stash-overlay
```

> 原生 Loon / Surge 文件请优先用上方 jsDelivr 直链；转接头适合其它客户端或临时转换。

## 使用注意

1. 关闭旧的 `qqnews.plugin` / 同类腾讯新闻去广告，避免冲突
2. 开启 MitM 并信任证书
3. 脚本日志应出现 `[qq-news-plus]`
4. 清除腾讯新闻缓存或重装后再验证

## 文件

- `qqnews-plus.plugin` — Loon
- `qqnews-plus.sgmodule` — Surge
- `qq-news-plus.js` — 共用脚本