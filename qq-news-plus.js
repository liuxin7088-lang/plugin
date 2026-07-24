/**
 * QQNews adblock plus
 * Target markers seen in capture 15_*:
 * - list badge "adIcon":"\u5e7f\u544a"
 * - body.adList (stringified JSON)
 * - data.widget_list[].widget_type == "ad_list"
 * - config.ad_info / data.ad_list.ad_info (stringified GDT payload)
 */

const url = $request.url || "";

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
  } catch (e) {
    console.log("[qq-news-plus] JSON parse fail");
    $done({});
    return;
  }

  if (url.includes("/v1/notification/pop_up")) {
    if (body.data) body.data = {};
    if (body.list) body.list = [];
    finish(body, "pop_up");
    return;
  }

  // Always strip known ad payload fields first
  const removed = stripAdPayloads(body);

  if (url.includes("/gw/page/")) {
    cleanGwPage(body);
    finish(body, "gw/page removed=" + removed);
    return;
  }

  if (
    url.includes("getQQNewsUnreadList") ||
    url.includes("getTagFeedList") ||
    url.includes("getRecommendSubList") ||
    url.includes("getQQNewsLimitList") ||
    url.includes("news_feed/hot_module_list") ||
    url.includes("pl_getSimpleNews") ||
    url.includes("searchPage") ||
    url.includes("video/related_info") ||
    url.includes("getQQNewsComment") ||
    url.includes("news.ssp.qq.com/app")
  ) {
    finish(body, "list removed=" + removed);
    return;
  }

  finish(body, "fallback removed=" + removed);
}

function finish(body, tag) {
  console.log("[qq-news-plus] " + tag + " " + shortPath(url));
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
    console.log("[qq-news-plus] widget_list " + before + "->" + data.widget_list.length);
  }
}

function isAdWidget(item) {
  if (!item || typeof item !== "object") return false;
  const t = String(item.widget_type || item.type || item.module_type || "").toLowerCase();
  if (
    t === "ad_list" ||
    t === "ad" ||
    t.indexOf("ad_") >= 0 ||
    t.indexOf("_ad") >= 0 ||
    t.indexOf("advert") >= 0
  ) {
    return true;
  }
  // nested ad_list object
  if (item.data && item.data.ad_list) return true;
  return false;
}

/**
 * Remove adList / ad_info payloads that carry adIcon badge text.
 * These are often STRINGIFIED json, not arrays.
 */
function stripAdPayloads(node) {
  let n = 0;
  const walk = (obj, depth) => {
    if (!obj || typeof obj !== "object" || depth > 10) return;
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) walk(obj[i], depth + 1);
      return;
    }
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      const lk = k.toLowerCase();
      if (
        lk === "adlist" ||
        lk === "ad_list" ||
        lk === "ad_info" ||
        lk === "adinfo" ||
        lk === "ads" ||
        lk === "bannerads" ||
        lk === "splash" ||
        lk === "splashad"
      ) {
        if (v != null && v !== "" && !(Array.isArray(v) && v.length === 0)) {
          n++;
          // keep type-ish empty: string ads use "" ; object use null; array use []
          if (typeof v === "string") obj[k] = "";
          else if (Array.isArray(v)) obj[k] = [];
          else obj[k] = null;
          continue;
        }
      }
      // empty adIcon badge if present as object field
      if ((k === "adIcon" || k === "icon") && v === "\u5e7f\u544a") {
        n++;
        obj[k] = "";
        continue;
      }
      if (v && typeof v === "object") walk(v, depth + 1);
    }
  };
  walk(node, 0);
  return n;
}