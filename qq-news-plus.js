/**
 * 腾讯新闻去广告（增强版）
 * 针对 app2smile/qq-news.js（2022）失效问题：
 * - 新接口 /gw/page/v4/event_detail 原脚本匹配不到
 * - 信息流除 adList 外，还有 widget_type / 条目字段混入的广告
 *
 * 适用：Loon / Surge / QX（http-response + requires-body）
 */

const url = $request.url || "";
const method = ($request.method || "").toUpperCase();

if (!$response || $response.body == null || $response.body === "") {
  $done({});
} else {
  try {
    run();
  } catch (e) {
    console.log(`[qq-news-plus] error: ${e}`);
    $done({});
  }
}

function run() {
  let body;
  try {
    body = JSON.parse($response.body);
  } catch (e) {
    console.log(`[qq-news-plus] JSON parse fail: ${url}`);
    $done({});
    return;
  }

  // 弹窗：直接清空
  if (url.includes("/v1/notification/pop_up")) {
    if (body.data) body.data = {};
    if (body.list) body.list = [];
    console.log("[qq-news-plus] pop_up cleared");
    $done({ body: JSON.stringify(body) });
    return;
  }

  // 开屏 SSP
  if (url.includes("news.ssp.qq.com/app")) {
    if (body.adList) body.adList = null;
    deepClean(body);
    console.log("[qq-news-plus] ssp splash");
    $done({ body: JSON.stringify(body) });
    return;
  }

  // gw/page/*（含 v4/event_detail、channel_feed）
  if (url.includes("/gw/page/")) {
    cleanGwPage(body);
    deepClean(body);
    console.log(`[qq-news-plus] gw/page cleaned: ${shortPath(url)}`);
    $done({ body: JSON.stringify(body) });
    return;
  }

  // 列表类：要闻、标签流、搜索、简讯等
  if (
    url.includes("getQQNewsUnreadList") ||
    url.includes("getTagFeedList") ||
    url.includes("news_feed/hot_module_list") ||
    url.includes("pl_getSimpleNews") ||
    url.includes("searchPage") ||
    url.includes("getRecommendSubList") ||
    url.includes("getQQNewsListItems") ||
    url.includes("getTwentyFourHourNews") ||
    url.includes("/gw/event/list")
  ) {
    if (body.adList != null) body.adList = null;
    if (body.ads != null) body.ads = null;
    cleanNewsArrays(body);
    deepClean(body);
    console.log(`[qq-news-plus] list cleaned: ${shortPath(url)}`);
    $done({ body: JSON.stringify(body) });
    return;
  }

  // 兜底：仍尝试清理
  deepClean(body);
  if (body.adList != null) body.adList = null;
  console.log(`[qq-news-plus] fallback: ${shortPath(url)}`);
  $done({ body: JSON.stringify(body) });
}

function shortPath(u) {
  try {
    return u.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
  } catch (e) {
    return u;
  }
}

function cleanGwPage(body) {
  const data = body && body.data;
  if (!data) return;

  if (Array.isArray(data.widget_list)) {
    const before = data.widget_list.length;
    data.widget_list = data.widget_list.filter((item) => !isAdWidget(item));
    console.log(`[qq-news-plus] widget_list ${before} -> ${data.widget_list.length}`);
  }

  // 部分页面广告挂在 module / modules / feed
  ["module_list", "modules", "feed_list", "list", "items", "newslist", "newsList"].forEach(
    (k) => {
      if (Array.isArray(data[k])) {
        data[k] = data[k].filter((item) => !isAdItem(item));
      }
    }
  );
}

function isAdWidget(item) {
  if (!item || typeof item !== "object") return false;
  const t = String(item.widget_type || item.type || item.module_type || "").toLowerCase();
  if (!t) return false;
  // 原脚本只去 ad_list；这里扩大匹配
  if (
    t === "ad_list" ||
    t === "ad" ||
    t.includes("ad_") ||
    t.includes("_ad") ||
    t.includes("advert") ||
    t.includes("splash") ||
    t.includes("banner_ad") ||
    t.includes("commercial")
  ) {
    return true;
  }
  // widget 内嵌列表再滤一层
  if (item.data && Array.isArray(item.data.list)) {
    item.data.list = item.data.list.filter((x) => !isAdItem(x));
  }
  if (Array.isArray(item.list)) {
    item.list = item.list.filter((x) => !isAdItem(x));
  }
  return false;
}

function isAdItem(item) {
  if (!item || typeof item !== "object") return false;

  // 明确广告标记
  if (
    item.is_ad === 1 ||
    item.is_ad === true ||
    item.isAd === 1 ||
    item.isAd === true ||
    item.adtype != null ||
    item.adType != null ||
    item.ad_type != null ||
    item.advertiser_id != null ||
    item.advertiserId != null ||
    item.ad_id != null ||
    item.adid != null ||
    item.adId != null ||
    item.adsid != null ||
    item.aid != null && String(item.ctype || item.articletype || "").toLowerCase().includes("ad")
  ) {
    return true;
  }

  const ctype = String(item.ctype || item.CType || item.articletype || item.articleType || "").toLowerCase();
  if (
    ctype === "ad" ||
    ctype === "advert" ||
    ctype.includes("ad_") ||
    ctype.startsWith("ad") && ctype.length <= 6
  ) {
    return true;
  }

  const showType = String(item.picShowType || item.show_type || item.showType || "").toLowerCase();
  if (showType.includes("ad")) return true;

  const title = String(item.title || item.desc || "");
  if (/广告|赞助|推广|sponsor/i.test(title) && (item.is_ad != null || item.ad_info || item.adInfo)) {
    return true;
  }

  if (item.ad_info || item.adInfo || item.adData || item.ad_data) return true;

  return false;
}

function cleanNewsArrays(obj) {
  if (!obj || typeof obj !== "object") return;
  const keys = [
    "newslist",
    "newsList",
    "list",
    "items",
    "data",
    "module_list",
    "modules",
    "feed_list",
    "secList",
    "sectionList",
  ];
  for (const k of keys) {
    if (Array.isArray(obj[k])) {
      obj[k] = obj[k].filter((item) => !isAdItem(item));
      // 二级
      obj[k].forEach((item) => {
        if (item && typeof item === "object") cleanNewsArrays(item);
      });
    } else if (obj[k] && typeof obj[k] === "object" && !Array.isArray(obj[k])) {
      cleanNewsArrays(obj[k]);
    }
  }
}

function deepClean(node, depth) {
  if (depth == null) depth = 0;
  if (depth > 8 || node == null) return;
  if (Array.isArray(node)) {
    for (let i = node.length - 1; i >= 0; i--) {
      if (isAdItem(node[i]) || isAdWidget(node[i])) {
        node.splice(i, 1);
      } else {
        deepClean(node[i], depth + 1);
      }
    }
    return;
  }
  if (typeof node !== "object") return;

  // 常见广告字段直接干掉
  [
    "adList",
    "ads",
    "ad_list",
    "adInfos",
    "ad_infos",
    "advertInfos",
    "bannerAds",
    "splash",
    "splash_ad",
    "splashAd",
  ].forEach((k) => {
    if (k in node) node[k] = Array.isArray(node[k]) ? [] : null;
  });

  Object.keys(node).forEach((k) => {
    const v = node[k];
    if (v && typeof v === "object") deepClean(v, depth + 1);
  });
}
