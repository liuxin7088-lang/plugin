/**
 * QQNews adblock plus v2 (Loon / Surge / Quantumult X)
 * Upgrades over v1:
 * 1. Prune entire ad cards from feed/list arrays instead of only blanking adIcon text.
 * 2. Catch feed video ads sharing omexts.tc.qq.com by matching GDT/AMS URL markers
 *    (pgdt.gtimg.cn, adsmind.gdtimg.com, vr.gdt.qq.com, rpt.gdt.qq.com, p.l.qq.com, etc.)
 *    while preserving normal news items and container nodes.
 * 3. Safely preserve JSON shape when clearing stringified ad payloads ("[]" / "{}").
 */

const url = ($request && $request.url) || "";

const AD_DOMAIN_RE =
  /(?:pgdt\.gtimg\.cn|pgdt\.ugdtimg\.com|adsmind\.u?gdtimg\.com|(?:vr|rpt|mi|v|c2|ii|q\.i)\.gdt\.qq\.com|(?:p|us|livep|lives|livec)\.l\.qq\.com|sdk\.e\.qq\.com)/i;

const AD_FIELD_KEYS = new Set([
  "adlist",
  "ad_list",
  "ad_info",
  "adinfo",
  "ad_data",
  "addata",
  "ads",
  "bannerads",
  "banner_ads",
  "splash",
  "splashad",
  "splash_ad",
  "gdt_ad",
  "ams_ad",
  "adinfolist",
  "ad_info_list",
]);

const CONTAINER_ARRAY_KEYS = new Set([
  "newslist",
  "idlist",
  "widget_list",
  "item_list",
  "items",
  "list",
  "articles",
  "feeds",
  "cards",
  "comments",
  "video_list",
  "channel_list",
  "tabs",
  "sections",
  "modules",
  "data_list",
  "sub_list",
  "child_list",
  "content_list",
]);

const NON_CONTAINER_ARRAY_KEYS = new Set([
  "labellist",
  "label_list",
  "tags",
  "thumbnails",
  "thumbnails_big",
  "thumbnails_qqnews",
  "thumbnails_qqnews_photo",
  "piclist",
  "pic_list",
  "images",
  "image_list",
  "exposures",
  "exposure_urls",
  "track_urls",
  "report_urls",
  "monitor_urls",
  "click_urls",
  "impression_urls",
]);

if (!$response || $response.body == null || $response.body === "") {
  $done({});
} else {
  try {
    run();
  } catch (e) {
    console.log("[qq-news-plus] error: " + e);
    $done({});
  }
}

function run() {
  let body;
  try {
    body = JSON.parse($response.body);
  } catch (_) {
    $done({});
    return;
  }

  if (!body || typeof body !== "object") {
    $done({});
    return;
  }

  if (url.includes("/v1/notification/pop_up") || url.includes("/gw/splash")) {
    if (body.data && typeof body.data === "object") body.data = {};
    if (Array.isArray(body.list)) body.list = [];
    finish(body, "popup/splash");
    return;
  }

  const stats = { items: 0, fields: 0 };

  // 1. Prune ad widgets and leaf ad cards from arrays before stripping residual fields
  pruneArrays(body, 0, stats);

  // 2. Strip remaining ad payload fields (e.g. top-level adList, config.ad_info, splash)
  stripAdPayloads(body, 0, stats);

  if (stats.items > 0 || stats.fields > 0 || url.includes("news.ssp.qq.com/app")) {
    finish(body, "items=" + stats.items + " fields=" + stats.fields);
  } else {
    $done({});
  }
}

function finish(body, tag) {
  console.log("[qq-news-plus] " + tag + " " + shortPath(url));
  $done({ body: JSON.stringify(body) });
}

function shortPath(u) {
  try {
    return u.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
  } catch (_) {
    return u;
  }
}

function looksLikeItemList(k, v) {
  if (!Array.isArray(v) || v.length === 0) return false;
  const lk = k.toLowerCase();
  if (AD_FIELD_KEYS.has(lk) || NON_CONTAINER_ARRAY_KEYS.has(lk)) return false;
  if (CONTAINER_ARRAY_KEYS.has(lk)) return true;
  if (v.length >= 2 && v[0] && typeof v[0] === "object" && !Array.isArray(v[0])) {
    const firstKeys = Object.keys(v[0]);
    if (firstKeys.length >= 4) return true;
  }
  return false;
}

function hasContentListChild(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (looksLikeItemList(k, obj[k])) return true;
  }
  return false;
}

function isContainerObject(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  if (hasContentListChild(obj)) return true;
  if (obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)) {
    if (hasContentListChild(obj.data)) return true;
  }
  return false;
}

function isAdWidgetType(val) {
  if (val == null || val === "") return false;
  const t = String(val).toLowerCase();
  return (
    t === "ad" ||
    t === "ad_list" ||
    t === "adlist" ||
    t === "advert" ||
    t === "splash" ||
    t === "splash_ad" ||
    /^ad[_-]/.test(t) ||
    /[_-]ad$/.test(t) ||
    t.indexOf("ad_list") >= 0 ||
    t.indexOf("advert") >= 0
  );
}

function hasAdLabel(item) {
  if (
    item.adIcon === "\u5e7f\u544a" ||
    item.ad_icon === "\u5e7f\u544a" ||
    item.tag === "\u5e7f\u544a" ||
    item.source === "\u5e7f\u544a" ||
    item.uinnick === "\u5e7f\u544a"
  ) {
    return true;
  }
  const labels = item.labelList || item.label_list || item.tags;
  if (Array.isArray(labels)) {
    for (let i = 0; i < labels.length; i++) {
      const lb = labels[i];
      if (lb === "\u5e7f\u544a") return true;
      if (lb && typeof lb === "object") {
        if (
          lb.word === "\u5e7f\u544a" ||
          lb.text === "\u5e7f\u544a" ||
          lb.name === "\u5e7f\u544a" ||
          lb.title === "\u5e7f\u544a"
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

function isNonEmptyAdValue(v) {
  if (v == null || v === "" || v === "[]" || v === "{}") return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "object") return Object.keys(v).length > 0;
  return true;
}

function hasAdUrlMarker(obj, depth) {
  if (obj == null || depth > 5) return false;
  if (typeof obj === "string") {
    return obj.length > 10 && AD_DOMAIN_RE.test(obj);
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length && i < 30; i++) {
      if (hasAdUrlMarker(obj[i], depth + 1)) return true;
    }
    return false;
  }
  if (typeof obj === "object") {
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k === "config") continue;
      if (hasAdUrlMarker(obj[k], depth + 1)) return true;
    }
  }
  return false;
}

function isAdItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;

  if (
    isAdWidgetType(item.widget_type) ||
    isAdWidgetType(item.module_type) ||
    isAdWidgetType(item.card_type)
  ) {
    return true;
  }
  if (item.data && typeof item.data === "object" && isNonEmptyAdValue(item.data.ad_list)) {
    if (!isContainerObject(item)) return true;
  }

  if (isContainerObject(item)) return false;

  if (
    item.is_ad === true ||
    item.is_ad === 1 ||
    item.is_ad === "1" ||
    item.isAd === true ||
    item.isAd === 1 ||
    item.isAd === "1" ||
    item.is_advert === true ||
    item.isAdvert === true
  ) {
    return true;
  }

  if (hasAdLabel(item)) return true;

  if (
    isNonEmptyAdValue(item.ad_info) ||
    isNonEmptyAdValue(item.adInfo) ||
    isNonEmptyAdValue(item.ad_data) ||
    isNonEmptyAdValue(item.adData) ||
    isNonEmptyAdValue(item.gdt_ad) ||
    isNonEmptyAdValue(item.ams_ad)
  ) {
    return true;
  }

  if (hasAdUrlMarker(item, 0)) return true;

  return false;
}

function pruneArrays(node, depth, stats) {
  if (!node || typeof node !== "object" || depth > 10) return;

  if (Array.isArray(node)) {
    for (let i = node.length - 1; i >= 0; i--) {
      const el = node[i];
      if (isAdItem(el)) {
        node.splice(i, 1);
        stats.items++;
      } else if (el && typeof el === "object") {
        pruneArrays(el, depth + 1, stats);
      }
    }
    return;
  }

  const keys = Object.keys(node);
  for (let i = 0; i < keys.length; i++) {
    const v = node[keys[i]];
    if (v && typeof v === "object") {
      pruneArrays(v, depth + 1, stats);
    }
  }
}

function emptyLike(v) {
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (trimmed.startsWith("[")) return "[]";
    if (trimmed.startsWith("{")) return "{}";
    return "";
  }
  if (Array.isArray(v)) return [];
  return null;
}

function stripAdPayloads(node, depth, stats) {
  if (!node || typeof node !== "object" || depth > 10) return;

  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      stripAdPayloads(node[i], depth + 1, stats);
    }
    return;
  }

  const keys = Object.keys(node);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = node[k];
    const lk = k.toLowerCase();

    if (AD_FIELD_KEYS.has(lk)) {
      if (isNonEmptyAdValue(v)) {
        node[k] = emptyLike(v);
        stats.fields++;
      }
      continue;
    }

    if ((k === "adIcon" || k === "ad_icon" || k === "icon") && v === "\u5e7f\u544a") {
      node[k] = "";
      stats.fields++;
      continue;
    }

    if (v && typeof v === "object") {
      stripAdPayloads(v, depth + 1, stats);
    }
  }
}
