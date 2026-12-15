/**
 * QQNews adblock plus v3 (Quantumult X / Loon / Surge)
 * Capture-verified enhancements:
 * 1. Prune entire ad cards from feed/list arrays using explicit markers + GDT/AMS URL fingerprints.
 * 2. Force detail-page ad kill switches (safe_cntl.close_all_ad=1, closeAllAd=1, closeCommentBanner=1)
 *    to prevent blank white ad placeholder boxes in article detail pages.
 * 3. Disable Yuanbao / AI floating widget & popups across pl_getSimpleNews, getUserExpConfs,
 *    i/getONSDict, and list items without breaking normal news content or audio playback.
 */

const url = ($request && $request.url) || "";

const AD_DOMAIN_RE =
  /(?:pgdt\.gtimg\.cn|pgdt\.ugdtimg\.com|adsmind\.u?gdtimg\.com|(?:vr|rpt|mi|v|c2|ii|q\.i)\.gdt\.qq\.com|(?:p|us|livep|lives|livec)\.l\.qq\.com|(?:p|op|n|k|h5|fe)\.ssp\.qq\.com|sdk\.e\.qq\.com|sdkreport\.e\.qq\.com|miaozhen\.com)/i;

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
  "news_list",
  "idlist",
  "widget_list",
  "item_list",
  "items",
  "list",
  "articles",
  "feeds",
  "cards",
  "comments",
  "cmt_list",
  "hotlist",
  "video_list",
  "channel_list",
  "tabs",
  "sections",
  "modules",
  "data_list",
  "sub_list",
  "child_list",
  "content_list",
  "default",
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

const EXP_DISABLE_KEYS = [
  "ai_question_switch",
  "is_show_ai_comment_summary",
  "gameAdSwitch",
  "extendItems_under_ad",
  "tl_hot_popup",
];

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

  const stats = { items: 0, fields: 0, switches: 0 };

  if (url.includes("/getUserExpConfs")) {
    cleanUserExpConfs(body, stats);
    if (stats.switches > 0) finish(body, "exp switches=" + stats.switches);
    else $done({});
    return;
  }

  if (url.includes("/i/getONSDict")) {
    cleanONSDict(body, stats);
    if (stats.switches > 0) finish(body, "ons switches=" + stats.switches);
    else $done({});
    return;
  }

  if (url.includes("/pl_getSimpleNews")) {
    cleanSimpleNews(body, stats);
  }

  // 1. Prune ad widgets and leaf ad cards from arrays
  pruneArrays(body, 0, stats);

  // 2. Strip remaining ad payloads & enforce ad/AI float kill switches
  stripAdPayloadsAndSwitches(body, 0, stats);

  if (
    stats.items > 0 ||
    stats.fields > 0 ||
    stats.switches > 0 ||
    url.includes("news.ssp.qq.com/app")
  ) {
    finish(
      body,
      "items=" + stats.items + " fields=" + stats.fields + " switches=" + stats.switches
    );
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

function cleanUserExpConfs(body, stats) {
  const patchMap = (map) => {
    if (!map || typeof map !== "object" || Array.isArray(map)) return;
    for (let i = 0; i < EXP_DISABLE_KEYS.length; i++) {
      const k = EXP_DISABLE_KEYS[i];
      if (k in map && map[k] !== "0" && map[k] !== 0 && map[k] !== false) {
        map[k] = typeof map[k] === "number" ? 0 : typeof map[k] === "boolean" ? false : "0";
        stats.switches++;
      }
    }
  };
  patchMap(body.expdata);
  patchMap(body.remoteExpData);
  if (Array.isArray(body.exp_confs)) {
    for (let i = 0; i < body.exp_confs.length; i++) {
      if (body.exp_confs[i] && typeof body.exp_confs[i] === "object") {
        patchMap(body.exp_confs[i].conf);
      }
    }
  }
}

function cleanONSDict(body, stats) {
  const data = body && body.data;
  if (!data || typeof data !== "object") return;

  const clearListKeys = [
    "wuwei_ww_app_hot_popup_config",
    "wuwei_ww_video_floating_layer",
    "wuwei_ww_video_app_layer",
  ];
  for (let i = 0; i < clearListKeys.length; i++) {
    const entry = data[clearListKeys[i]];
    if (entry && Array.isArray(entry.data) && entry.data.length > 0) {
      entry.data = [];
      stats.switches++;
    }
  }

  const mem = data.wuwei_ww_app_memory_config;
  if (mem && Array.isArray(mem.data)) {
    for (let i = 0; i < mem.data.length; i++) {
      if (mem.data[i] && mem.data[i].key === "splash_showtime" && mem.data[i].value !== "0") {
        mem.data[i].value = "0";
        stats.switches++;
      }
    }
  }
}

function cleanSimpleNews(body, stats) {
  if (!body || typeof body !== "object") return;
  // Force official detail-page ad off switch to prevent blank white ad boxes
  if (body.safe_cntl && typeof body.safe_cntl === "object") {
    if (body.safe_cntl.close_all_ad !== 1) {
      body.safe_cntl.close_all_ad = 1;
      stats.switches++;
    }
  } else {
    body.safe_cntl = { close_all_ad: 1 };
    stats.switches++;
  }
  if (body.closeAllAd !== 1) {
    body.closeAllAd = 1;
    stats.switches++;
  }
  if (body.closeCommentBanner !== 1) {
    body.closeCommentBanner = 1;
    stats.switches++;
  }
  // Disable Yuanbao / AI floating assistant & AI podcast (人像播客) floating pill
  if (body.ai_switch !== false) {
    body.ai_switch = false;
    stats.switches++;
  }
  if (body.ai_feedback_switch !== false) {
    body.ai_feedback_switch = false;
    stats.switches++;
  }
  if (body.ai_first_question != null) {
    delete body.ai_first_question;
    stats.switches++;
  }
  if (body.ai_bk_audio && typeof body.ai_bk_audio === "object") {
    body.ai_bk_audio = { audio_switch: 0, audio_cover: "", audio_info: [] };
    stats.switches++;
  }
}

function looksLikeItemList(k, v) {
  if (!Array.isArray(v) || v.length === 0) return false;
  const lk = k.toLowerCase();
  if (AD_FIELD_KEYS.has(lk) || NON_CONTAINER_ARRAY_KEYS.has(lk)) return false;
  if (CONTAINER_ARRAY_KEYS.has(lk)) return true;
  if (v.length >= 2 && v[0] && typeof v[0] === "object" && !Array.isArray(v[0])) {
    if (Object.keys(v[0]).length >= 4) return true;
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
  if (obj.newsModule && typeof obj.newsModule === "object" && !Array.isArray(obj.newsModule)) {
    if (hasContentListChild(obj.newsModule)) return true;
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

function stripAdPayloadsAndSwitches(node, depth, stats) {
  if (!node || typeof node !== "object" || depth > 10) return;

  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      stripAdPayloadsAndSwitches(node[i], depth + 1, stats);
    }
    return;
  }

  // Enforce closeAllAd & disable AI float switch on article cards
  if ("articletype" in node) {
    if (node.closeAllAd !== 1) {
      node.closeAllAd = 1;
      stats.switches++;
    }
    if (node.switch_control && typeof node.switch_control === "object") {
      if (node.switch_control.ai_switch !== 0) {
        node.switch_control.ai_switch = 0;
        stats.switches++;
      }
    }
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

    if (k === "ai_podcast_radio_list" && Array.isArray(v) && v.length > 0) {
      node[k] = [];
      stats.switches++;
      continue;
    }

    if (k === "safe_cntl" && v && typeof v === "object" && v.close_all_ad === 0) {
      v.close_all_ad = 1;
      stats.switches++;
    }

    if (v && typeof v === "object") {
      stripAdPayloadsAndSwitches(v, depth + 1, stats);
    }
  }
}
