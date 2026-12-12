"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // src/core/utils.ts
  function escapeHtml(value) {
    return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }
  function normalizeUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    const text = value.trim();
    const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(text);
    let url = URL.parse(hasScheme ? text : `https://${text}`);
    if (url && !hasScheme && LOCAL_HOST.test(url.hostname)) url = URL.parse(`http://${text}`);
    return url && BOOKMARK_PROTOCOLS.has(url.protocol) && url.hostname ? url.href : "";
  }
  function addressFromInput(text) {
    if (/\s/.test(text)) return "";
    const url = URL.parse(normalizeUrl(text));
    if (!url) return "";
    if (/^[a-z][a-z\d+.-]*:\/\//i.test(text)) return url.href;
    if (url.username || url.password) return "";
    return LOCAL_HOST.test(url.hostname) || /\.(?:[a-z]{2,}|xn--[\w-]+)\.?$/i.test(url.hostname) ? url.href : "";
  }
  function sanitizeRemoteUrl(value, allowImageData = false) {
    if (typeof value !== "string") return "";
    const text = value.trim();
    if (allowImageData && text.startsWith("data:image/")) return text;
    const url = URL.parse(text);
    return url?.protocol === "https:" ? url.href : "";
  }
  function cleanText(value, maxLength) {
    return typeof value === "string" ? value.trim().toWellFormed().slice(0, maxLength).replace(/[\uD800-\uDBFF]$/, "") : "";
  }
  function cleanDisplayName(value) {
    return cleanText(value, 160).replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, "");
  }
  function siteLabel(hostname) {
    const host = hostname.toLowerCase().replace(/^www\./, "");
    const known = knownSiteName(host);
    if (known) return known;
    if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":")) return host;
    const label = domainLabel(host);
    return Object.hasOwn(BRAND_NAMES, label) ? BRAND_NAMES[label] : label.charAt(0).toUpperCase() + label.slice(1);
  }
  function knownSiteName(hostname) {
    const host = hostname.toLowerCase().replace(/^www\./, "");
    if (Object.hasOwn(HOST_NAMES, host)) return HOST_NAMES[host];
    if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":")) return null;
    const parts = host.split(".");
    if (parts.length - suffixLength(parts) !== 1) return null;
    const name = domainLabel(host);
    return Object.hasOwn(BRAND_NAMES, name) ? BRAND_NAMES[name] : null;
  }
  function suffixLength(parts) {
    return parts.length > 2 && TWO_LEVEL_SUFFIXES.has(parts.slice(-2).join(".")) ? 2 : 1;
  }
  function domainLabel(host) {
    const parts = host.split(".");
    return parts[parts.length - suffixLength(parts) - 1] ?? host;
  }
  function isAddressLike(value) {
    const text = value.trim();
    if (!text || /\s/.test(text)) return false;
    if (/^https?:\/\//i.test(text)) return Boolean(URL.parse(text));
    if (/^www\./i.test(text)) return /^www\.[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/i.test(text);
    const parsed = URL.parse(`https://${text}`);
    if (!parsed || parsed.username || parsed.password) return false;
    const host = parsed.hostname;
    if (LOCAL_HOST.test(host)) return true;
    if (!host.includes(".")) return false;
    const tld = host.slice(host.lastIndexOf(".") + 1).toLowerCase();
    if (!COMMON_TLDS.has(tld) && !tld.startsWith("xn--")) return false;
    if (!parsed.port && !text.includes("/") && text !== text.toLowerCase()) return false;
    return true;
  }
  function truncate(value, maxLength) {
    const text = String(value ?? "");
    return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}\u2026`;
  }
  function isManagedFavicon(value) {
    const icon2 = String(value ?? "");
    return /^https:\/\/www\.google\.com\/s2\/favicons/i.test(icon2) || /^chrome-extension:\/\/[^/]+\/_favicon\//i.test(icon2);
  }
  function faviconUrl(pageUrl, size = 128) {
    const page = URL.parse(pageUrl);
    const favicon = URL.parse(chrome.runtime.getURL("/_favicon/"));
    if (!page || !favicon) return DEFAULT_ICON;
    favicon.searchParams.set("pageUrl", page.href);
    favicon.searchParams.set("size", String(size));
    return favicon.href;
  }
  function faviconSrcSet(pageUrl) {
    return [64, 128, 256].map((size) => `${faviconUrl(pageUrl, size)} ${size}w`).join(", ");
  }
  function bookmarkIcon(bookmark) {
    return !bookmark.icon || isManagedFavicon(bookmark.icon) ? faviconUrl(bookmark.url) : bookmark.icon;
  }
  function bookmarkIconSrcSet(bookmark) {
    return !bookmark.icon || isManagedFavicon(bookmark.icon) ? faviconSrcSet(bookmark.url) : "";
  }
  function bookmarkIconCanUpgrade(bookmark) {
    return Boolean(bookmark.icon && !isManagedFavicon(bookmark.icon));
  }
  function bookmarkIconFallback(bookmark) {
    return bookmark.icon && !isManagedFavicon(bookmark.icon) ? faviconUrl(bookmark.url) : DEFAULT_ICON;
  }
  function compareBookmarks(left, right) {
    return left.order - right.order || String(left.id).localeCompare(String(right.id));
  }
  var DEFAULT_ICON, BOOKMARK_PROTOCOLS, LOCAL_HOST, ROOT_FOLDER, TWO_LEVEL_SUFFIXES, HOST_NAMES, BRAND_NAMES, COMMON_TLDS;
  var init_utils = __esm({
    "src/core/utils.ts"() {
      "use strict";
      DEFAULT_ICON = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHZpZXdCb3g9IjAgMCAzMiAzMiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHJ4PSI4IiBmaWxsPSIjNjM2NmYxIi8+PHBhdGggZD0iTTE2IDhWMjRNOCAxNkgyNCIgc3Ryb2tlPSJ3aGl0ZSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4=";
      BOOKMARK_PROTOCOLS = /* @__PURE__ */ new Set(["http:", "https:", "chrome-extension:"]);
      LOCAL_HOST = /^(localhost|.+\.localhost|.+\.local|\d{1,3}(\.\d{1,3}){3}|\[[\da-f:.]+\])$/i;
      ROOT_FOLDER = "\u5168\u90E8";
      TWO_LEVEL_SUFFIXES = /* @__PURE__ */ new Set([
        "com.cn",
        "net.cn",
        "org.cn",
        "gov.cn",
        "edu.cn",
        "com.hk",
        "com.tw",
        "co.jp",
        "ne.jp",
        "or.jp",
        "co.kr",
        "co.uk",
        "org.uk",
        "ac.uk",
        "com.au",
        "co.nz",
        "com.br",
        "co.in",
        "com.sg"
      ]);
      HOST_NAMES = {
        "mail.google.com": "Gmail",
        "docs.google.com": "Google \u6587\u6863",
        "drive.google.com": "Google \u4E91\u7AEF\u786C\u76D8",
        "translate.google.com": "Google \u7FFB\u8BD1",
        "maps.google.com": "Google \u5730\u56FE",
        "music.youtube.com": "YouTube Music",
        "news.ycombinator.com": "Hacker News",
        "developer.mozilla.org": "MDN",
        "chat.openai.com": "ChatGPT"
      };
      BRAND_NAMES = {
        "163": "\u7F51\u6613",
        baidu: "\u767E\u5EA6",
        bgm: "Bangumi",
        bilibili: "Bilibili",
        chatgpt: "ChatGPT",
        douban: "\u8C46\u74E3",
        github: "GitHub",
        icloud: "iCloud",
        jd: "\u4EAC\u4E1C",
        linkedin: "LinkedIn",
        moegirl: "\u840C\u5A18\u767E\u79D1",
        myanimelist: "MyAnimeList",
        npmjs: "npm",
        openai: "OpenAI",
        pixiv: "pixiv",
        qq: "QQ",
        sspai: "\u5C11\u6570\u6D3E",
        stackoverflow: "Stack Overflow",
        taobao: "\u6DD8\u5B9D",
        v2ex: "V2EX",
        weibo: "\u5FAE\u535A",
        youtube: "YouTube",
        zhihu: "\u77E5\u4E4E"
      };
      COMMON_TLDS = /* @__PURE__ */ new Set([
        "com",
        "org",
        "net",
        "edu",
        "gov",
        "mil",
        "int",
        "io",
        "co",
        "ai",
        "app",
        "dev",
        "me",
        "cc",
        "tv",
        "gg",
        "cn",
        "hk",
        "tw",
        "jp",
        "kr",
        "uk",
        "de",
        "fr",
        "au",
        "ca",
        "in",
        "sg",
        "br",
        "nz",
        "ru",
        "nl",
        "eu",
        "us",
        "ch",
        "se",
        "no",
        "es",
        "it",
        "pl",
        "be",
        "at",
        "info",
        "biz",
        "xyz",
        "top",
        "site",
        "online",
        "tech",
        "page",
        "run",
        "moe",
        "ac",
        "so",
        "sh",
        "to",
        "fm",
        "ly",
        "im",
        "is",
        "la",
        "pro",
        "cloud",
        "space",
        "local",
        "localhost",
        "test",
        "example",
        "internal"
      ]);
    }
  });

  // src/core/backup.ts
  function sanitizeImportedData(value) {
    if (!isRecord(value)) throw new Error("Backup data must be an object");
    const bookmarks = sanitizeBookmarks(Array.isArray(value.bookmarks) ? value.bookmarks : [], true);
    return {
      bookmarks,
      folders: normalizeFolders(value.folders, bookmarks),
      settings: sanitizeSettings(value.settings),
      recentSearches: normalizeRecentSearches(value.recentSearches),
      lastBackupPrompt: finiteNumber(value.lastBackupPrompt, 0)
    };
  }
  function sanitizeBookmarks(values, mergeDuplicates = false) {
    const bookmarks = [];
    const seen = /* @__PURE__ */ new Set();
    const ids = /* @__PURE__ */ new Set();
    values.forEach((raw, index) => {
      if (!isRecord(raw)) return;
      const url = normalizeUrl(raw.url);
      if (!url) return;
      const folder = cleanText(raw.folder, 80) || ROOT_FOLDER;
      const key = `${folder}|${url}`;
      if (mergeDuplicates && seen.has(key)) return;
      seen.add(key);
      let id = typeof raw.id === "number" || typeof raw.id === "string" ? raw.id : "";
      if (!String(id).trim() || ids.has(String(id))) {
        id = `recovered-${index}`;
        while (ids.has(String(id))) id += "-";
      }
      ids.add(String(id));
      const order = Number(raw.order);
      bookmarks.push({
        id,
        folder,
        url,
        name: cleanText(raw.name, 160) || new URL(url).hostname,
        icon: sanitizeBookmarkIcon(raw.icon),
        order: Number.isFinite(order) ? order : index
      });
    });
    renumberFolders(bookmarks);
    return bookmarks;
  }
  function renumberFolders(bookmarks) {
    Map.groupBy(bookmarks, (bookmark) => bookmark.folder).forEach((list) => {
      list.sort(compareBookmarks).forEach((bookmark, index) => {
        bookmark.order = index;
      });
    });
  }
  function normalizeFolders(value, bookmarks) {
    const folders = /* @__PURE__ */ new Set([ROOT_FOLDER]);
    if (Array.isArray(value)) value.forEach((item) => {
      const name = cleanText(item, 80);
      if (name) folders.add(name);
    });
    bookmarks.forEach((bookmark) => folders.add(bookmark.folder));
    return [...folders];
  }
  function normalizeRecentSearches(value) {
    if (!Array.isArray(value)) return [];
    return value.map((item) => cleanText(item, 200)).filter(Boolean).slice(0, 20);
  }
  function sanitizeSettings(value) {
    const source = isRecord(value) ? value : {};
    const layout = isRecord(source.layout) ? source.layout : {};
    const wallpaper = isRecord(source.wallpaper) ? source.wallpaper : {};
    const appearance = isRecord(source.appearance) ? source.appearance : {};
    const defaults = DEFAULT_SETTINGS;
    const searchEngines = ["google", "bing", "baidu", "duckduckgo"];
    const wallpaperTypes = ["gradient", "local", "video"];
    const wallpaperType = typeof wallpaper.type === "string" && wallpaperTypes.includes(wallpaper.type) ? wallpaper.type : defaults.wallpaper.type;
    return {
      layout: {
        showClock: booleanOr(layout.showClock, defaults.layout.showClock),
        showSearch: booleanOr(layout.showSearch, defaults.layout.showSearch),
        showBookmarks: booleanOr(layout.showBookmarks, defaults.layout.showBookmarks),
        showStatus: booleanOr(layout.showStatus, defaults.layout.showStatus),
        showRecent: booleanOr(layout.showRecent, defaults.layout.showRecent),
        openInNewTab: booleanOr(layout.openInNewTab, defaults.layout.openInNewTab),
        searchEngine: typeof layout.searchEngine === "string" && searchEngines.includes(layout.searchEngine) ? layout.searchEngine : defaults.layout.searchEngine,
        saveSearches: booleanOr(layout.saveSearches, defaults.layout.saveSearches),
        backupReminder: booleanOr(layout.backupReminder, defaults.layout.backupReminder)
      },
      wallpaper: {
        type: wallpaperType,
        value: wallpaperType === "gradient" ? "" : sanitizeWallpaperValue(wallpaper.value),
        blur: clampNumber(wallpaper.blur, 0, 40, defaults.wallpaper.blur),
        overlay: clampNumber(wallpaper.overlay, 0, 60, defaults.wallpaper.overlay),
        framing: sanitizeFraming(wallpaper.framing),
        idleHide: booleanOr(wallpaper.idleHide, defaults.wallpaper.idleHide),
        pauseOnBattery: booleanOr(wallpaper.pauseOnBattery, defaults.wallpaper.pauseOnBattery),
        pauseWhenHidden: booleanOr(wallpaper.pauseWhenHidden, defaults.wallpaper.pauseWhenHidden),
        sound: booleanOr(wallpaper.sound, defaults.wallpaper.sound)
      },
      appearance: {
        clockFormat: appearance.clockFormat === "12h" ? "12h" : "24h",
        dateFormat: appearance.dateFormat === "short" ? "short" : "long",
        hdrHighlights: booleanOr(appearance.hdrHighlights, defaults.appearance.hdrHighlights),
        theme: appearance.theme === "light" || appearance.theme === "dark" ? appearance.theme : "auto",
        glass: appearance.glass === "tinted" ? "tinted" : "clear",
        reduceTransparency: booleanOr(appearance.reduceTransparency, defaults.appearance.reduceTransparency)
      }
    };
  }
  function dataUrlToBlob(dataUrl) {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) return null;
    const offset = dataUrl.indexOf(",");
    if (offset < 0) return null;
    const header = dataUrl.slice(0, offset);
    const payload = dataUrl.slice(offset + 1);
    if (!payload) return null;
    const mime = header.match(/^data:([^;,]+)/)?.[1] ?? "application/octet-stream";
    try {
      const bytes = header.includes(";base64") ? Uint8Array.fromBase64(payload) : new TextEncoder().encode(decodeURIComponent(payload));
      return new Blob([bytes], { type: mime });
    } catch {
      return null;
    }
  }
  function sanitizeBookmarkIcon(value) {
    const icon2 = sanitizeRemoteUrl(value, true);
    if (icon2.startsWith("data:")) return icon2.length > MAX_INLINE_ICON_LENGTH ? "" : icon2;
    return icon2.length > 2048 ? "" : icon2;
  }
  function sanitizeWallpaperValue(value) {
    return typeof value === "string" && /^(local|online)-\d+$/.test(value) ? value : "";
  }
  function sanitizeFraming(value) {
    const source = isRecord(value) ? value : {};
    const fallback = DEFAULT_SETTINGS.wallpaper.framing;
    return {
      scale: clampNumber(source.scale, 1e-4, 5, fallback.scale),
      x: clampNumber(source.x, 0, 1, fallback.x),
      y: clampNumber(source.y, 0, 1, fallback.y)
    };
  }
  function booleanOr(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }
  function clampNumber(value, minimum, maximum, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
  }
  function finiteNumber(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }
  function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }
  var DEFAULT_SETTINGS, MAX_INLINE_ICON_LENGTH;
  var init_backup = __esm({
    "src/core/backup.ts"() {
      "use strict";
      init_utils();
      DEFAULT_SETTINGS = {
        layout: {
          showClock: true,
          showSearch: true,
          showBookmarks: true,
          showStatus: true,
          showRecent: true,
          openInNewTab: false,
          searchEngine: "google",
          saveSearches: true,
          backupReminder: true
        },
        wallpaper: {
          type: "gradient",
          value: "",
          blur: 0,
          overlay: 12,
          framing: { scale: 1, x: 0.5, y: 0.5 },
          idleHide: true,
          pauseOnBattery: true,
          pauseWhenHidden: true,
          sound: false
        },
        appearance: {
          clockFormat: "24h",
          dateFormat: "long",
          hdrHighlights: true,
          theme: "auto",
          glass: "clear",
          reduceTransparency: false
        }
      };
      MAX_INLINE_ICON_LENGTH = 4096;
    }
  });

  // src/core/bookmark-storage.ts
  function bookmarkChunkKey(index) {
    return `${CHUNK_PREFIX}${index}`;
  }
  function encodeBookmarks(bookmarks) {
    const encoder = new TextEncoder();
    const chunks = [];
    let current = [];
    let size = 2;
    bookmarks.forEach((bookmark) => {
      const bytes = encoder.encode(JSON.stringify(bookmark)).length + 1;
      if (bytes + 2 > ITEM_BUDGET) throw new Error(`\u4E66\u7B7E\u201C${bookmark.name}\u201D\u6570\u636E\u8FC7\u5927\uFF0C\u65E0\u6CD5\u540C\u6B65`);
      if (current.length && size + bytes > ITEM_BUDGET) {
        chunks.push(current);
        current = [];
        size = 2;
      }
      current.push(bookmark);
      size += bytes;
    });
    if (current.length) chunks.push(current);
    const values = { [BOOKMARK_CHUNKS_KEY]: chunks.length };
    chunks.forEach((chunk, index) => {
      values[bookmarkChunkKey(index)] = chunk;
    });
    values.bookmarkDigest = digest(bookmarks);
    return { values, count: chunks.length };
  }
  function digest(rows) {
    let hash2 = 2166136261;
    const data = JSON.stringify(rows, ["id", "name", "url", "icon", "folder", "order"]);
    for (let i = 0; i < data.length; ++i) hash2 = Math.imul(hash2 ^ data.charCodeAt(i), 16777619);
    return hash2.toString(16);
  }
  function decodeBookmarks(stored) {
    const count = BOOKMARK_CHUNKS_KEY in stored ? stored[BOOKMARK_CHUNKS_KEY] : 0;
    const error = new Error("\u4E66\u7B7E\u540C\u6B65\u5C1A\u4E0D\u5B8C\u6574\uFF0C\u5DF2\u6682\u505C\u8986\u76D6\u5199\u5165\u3002\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002\u6709\u5B8C\u6574\u5FEB\u7167\u65F6\u53EF\u5728\u201C\u6570\u636E\u201D\u4E2D\u4EC5\u5BFC\u51FA\u6570\u636E\u3002");
    if (typeof count !== "number" || !Number.isInteger(count) || count < 0 || count > 512) throw error;
    if (!(BOOKMARK_CHUNKS_KEY in stored) && Object.keys(stored).some(isChunk)) throw error;
    const rows = [];
    for (let i = 0; i < count; ++i) {
      const chunk = stored[bookmarkChunkKey(i)];
      if (!Array.isArray(chunk)) throw error;
      rows.push(...chunk);
    }
    if (stored.bookmarkDigest !== void 0 && stored.bookmarkDigest !== digest(rows)) throw error;
    return rows;
  }
  function isChunk(key) {
    return /^bookmarks\.\d+$/.test(key);
  }
  function staleBookmarkKeys(stored, count) {
    return Object.keys(stored).filter((key) => isChunk(key) && Number(key.slice(CHUNK_PREFIX.length)) >= count);
  }
  function checkFolders(folders) {
    if (new TextEncoder().encode("folders" + JSON.stringify(folders)).length > 8192) {
      throw new Error("\u6587\u4EF6\u5939\u540D\u79F0\u5408\u8BA1\u8D85\u8FC7\u540C\u6B65\u5355\u9879 8 KB \u4E0A\u9650\uFF0C\u8BF7\u7F29\u77ED\u540D\u79F0\u6216\u51CF\u5C11\u6587\u4EF6\u5939");
    }
  }
  var BOOKMARK_CHUNKS_KEY, CHUNK_PREFIX, ITEM_BUDGET;
  var init_bookmark_storage = __esm({
    "src/core/bookmark-storage.ts"() {
      "use strict";
      BOOKMARK_CHUNKS_KEY = "bookmarkChunks";
      CHUNK_PREFIX = "bookmarks.";
      ITEM_BUDGET = 7600;
    }
  });

  // src/core/storage.ts
  function sync() {
    return chrome.storage.sync;
  }
  function local() {
    return chrome.storage.local;
  }
  async function storageGet(keys) {
    return await sync().get(keys) ?? {};
  }
  async function storageSet(values) {
    try {
      await sync().set(values);
    } catch (error) {
      throw new Error(describeWriteError(error instanceof Error ? error.message : String(error)), { cause: error });
    }
  }
  async function storageRemove(keys) {
    await sync().remove(keys);
  }
  async function storageClear() {
    await sync().clear();
  }
  async function localGet(keys) {
    return await local().get(keys) ?? {};
  }
  async function localSet(values) {
    try {
      await local().set(values);
    } catch (error) {
      throw new Error(error instanceof Error && error.message ? error.message : "\u4FDD\u5B58\u5931\u8D25", { cause: error });
    }
  }
  async function storageBytesInUse() {
    try {
      return typeof sync().getBytesInUse === "function" ? await sync().getBytesInUse(null) : null;
    } catch {
      return null;
    }
  }
  function onStorageChanged(callback) {
    chrome.storage.onChanged?.addListener?.((changes, areaName) => {
      if (areaName === "sync" || areaName === "local") callback(areaName, Object.keys(changes));
    });
  }
  function describeWriteError(message = "") {
    if (/QUOTA_BYTES_PER_ITEM/i.test(message)) return "\u5355\u9879\u6570\u636E\u8D85\u8FC7 Chrome \u540C\u6B65\u7684 8 KB \u4E0A\u9650\uFF0C\u8BF7\u7F29\u77ED\u540D\u79F0\u6216\u6539\u7528\u56FE\u6807\u7F51\u5740\u540E\u91CD\u8BD5";
    if (/QUOTA_BYTES/i.test(message)) return "Chrome \u540C\u6B65\u7A7A\u95F4\u5DF2\u6EE1\uFF08\u4E0A\u9650\u7EA6 100 KB\uFF09\uFF0C\u8BF7\u5220\u9664\u90E8\u5206\u4E66\u7B7E\u6216\u81EA\u5B9A\u4E49\u56FE\u6807\u540E\u91CD\u8BD5";
    if (/MAX_WRITE_OPERATIONS/i.test(message)) return "\u64CD\u4F5C\u592A\u9891\u7E41\uFF0CChrome \u6682\u65F6\u9650\u5236\u4E86\u540C\u6B65\u5199\u5165\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5";
    return message || "\u4FDD\u5B58\u5931\u8D25";
  }
  var init_storage = __esm({
    "src/core/storage.ts"() {
      "use strict";
    }
  });

  // src/core/media-store.ts
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error("\u65E0\u6CD5\u8BFB\u53D6\u672C\u5730\u58C1\u7EB8"));
      reader.readAsDataURL(blob);
    });
  }
  var DATABASE, STORE, KINDS, MediaStore, mediaStore;
  var init_media_store = __esm({
    "src/core/media-store.ts"() {
      "use strict";
      DATABASE = "infinity-wallpaper";
      STORE = "wallpapers";
      KINDS = ["image", "video"];
      MediaStore = class {
        database = null;
        async get(kind) {
          const database = await this.open();
          return new Promise((resolve, reject) => {
            const request = database.transaction(STORE, "readonly").objectStore(STORE).get(kind);
            request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null);
            request.onerror = () => reject(request.error ?? new Error("\u65E0\u6CD5\u8BFB\u53D6\u672C\u5730\u58C1\u7EB8"));
          });
        }
        async snapshot() {
          const [image, video] = await Promise.all(KINDS.map((kind) => this.get(kind)));
          return { image, video };
        }
        /** Both slots and their undo record change in one IndexedDB transaction. */
        async swap(id, next) {
          const previous = await this.snapshot();
          await this.write((store) => {
            store.put({ id, previous }, "undo");
            for (const kind of KINDS) {
              if (next[kind]) store.put(next[kind], kind);
              else store.delete(kind);
            }
          });
        }
        async finish(id, rollback) {
          await this.write((store) => {
            const request = store.get("undo");
            request.onsuccess = () => {
              const undo = request.result;
              if (undo?.id !== id) return;
              if (rollback) {
                for (const kind of KINDS) {
                  if (undo.previous[kind]) store.put(undo.previous[kind], kind);
                  else store.delete(kind);
                }
              }
              store.delete("undo");
            };
          });
        }
        async write(run) {
          const database = await this.open();
          await new Promise((resolve, reject) => {
            const transaction = database.transaction(STORE, "readwrite");
            try {
              run(transaction.objectStore(STORE));
            } catch (error) {
              transaction.abort();
              reject(error);
            }
            transaction.oncomplete = () => resolve();
            transaction.onabort = () => reject(transaction.error ?? new Error("\u672C\u5730\u58C1\u7EB8\u5B58\u50A8\u5DF2\u4E2D\u6B62"));
          });
        }
        /** One connection for the page; it is dropped if it fails or another page upgrades the database. */
        open() {
          this.database ??= new Promise((resolve, reject) => {
            const request = indexedDB.open(DATABASE, 1);
            request.onupgradeneeded = () => {
              if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
            };
            request.onsuccess = () => {
              const database = request.result;
              database.onversionchange = () => {
                database.close();
                this.database = null;
              };
              database.onclose = () => {
                this.database = null;
              };
              resolve(database);
            };
            request.onerror = () => reject(request.error ?? new Error("\u65E0\u6CD5\u6253\u5F00\u58C1\u7EB8\u6570\u636E\u5E93"));
          });
          this.database.catch(() => {
            this.database = null;
          });
          return this.database;
        }
      };
      mediaStore = new MediaStore();
    }
  });

  // src/core/coordinator.ts
  function exclusive(work) {
    const run = async () => {
      const device = await localGet(["wallpaper", "pendingMedia"]);
      const pending = device.pendingMedia;
      if (pending) {
        let committed = pending.committed === true;
        if (!committed && pending.operation === "import") {
          committed = (await storageGet(["importCommit"])).importCommit === pending.id;
        } else if (!committed && pending.prepared && pending.operation === "reset") {
          committed = !Object.keys(await storageGet(null)).length;
        }
        await mediaStore.finish(pending.id, !committed);
        if (!committed) device.wallpaper = pending.previous;
        await localSet({ wallpaper: device.wallpaper, pendingMedia: null });
      }
      return work(device);
    };
    if (globalThis.navigator?.locks) return navigator.locks.request("infinity-state", run);
    const result = queue.then(run, run);
    queue = result.catch(() => void 0);
    return result;
  }
  async function changeMedia(previous, wallpaper, media, operation, sync2) {
    const pending = { id: crypto.randomUUID(), previous, operation };
    await localSet({ pendingMedia: pending });
    let swapped = false;
    try {
      await mediaStore.swap(pending.id, media);
      swapped = true;
      if (sync2) {
        await localSet({ wallpaper, pendingMedia: { ...pending, prepared: true } });
        await sync2(pending.id);
      } else {
        await localSet({ wallpaper, pendingMedia: { ...pending, committed: true } });
      }
    } catch (error) {
      try {
        if (swapped) await mediaStore.finish(pending.id, true);
        await localSet({ wallpaper: previous, pendingMedia: null });
      } catch (recovery) {
        throw new Error(`\u4FDD\u5B58\u5931\u8D25\uFF0C\u539F\u6570\u636E\u6062\u590D\u5C1A\u672A\u5B8C\u6210\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u9875\u9762\uFF1A${String(recovery)}`, { cause: error });
      }
      throw error;
    }
    try {
      await mediaStore.finish(pending.id, false);
      await localSet({ pendingMedia: null });
    } catch {
    }
  }
  var queue;
  var init_coordinator = __esm({
    "src/core/coordinator.ts"() {
      "use strict";
      init_media_store();
      init_storage();
      queue = Promise.resolve();
    }
  });

  // src/core/store.ts
  function initialState() {
    return {
      bookmarks: [],
      folders: [ROOT_FOLDER],
      settings: structuredClone(DEFAULT_SETTINGS),
      recentSearches: [],
      lastBackupPrompt: 0
    };
  }
  function sameChunk(old, next) {
    if (!Array.isArray(old) || !Array.isArray(next) || old.length !== next.length) return false;
    return next.every((bookmark, index) => {
      const previous = old[index];
      return isRecord(previous) && Object.keys(previous).length === Object.keys(bookmark).length && Object.keys(bookmark).every((key) => previous[key] === bookmark[key]);
    });
  }
  function requireFolder(folders, name) {
    if (!folders.includes(name)) throw missingFolder();
    return name;
  }
  function syncedSettings(settings) {
    const { wallpaper: _wallpaper, ...synced } = settings;
    return synced;
  }
  function fitRecentSearches(searches) {
    const encoder = new TextEncoder();
    const kept = [];
    let size = encoder.encode("recentSearches[]").length;
    for (const search of searches.slice(0, RECENT_SEARCH_LIMIT)) {
      size += encoder.encode(JSON.stringify(search)).length + 1;
      if (size > RECENT_SEARCH_BUDGET) break;
      kept.push(search);
    }
    return kept;
  }
  function diff(previous, next) {
    const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
    return ALL_CHANGES.filter((change) => {
      if (!change.startsWith("settings.")) return !same(previous[change], next[change]);
      const section = change.slice("settings.".length);
      return !same(previous.settings[section], next.settings[section]);
    });
  }
  function normalizeBookmarkInput(input, state, id = `${Date.now()}-${crypto.randomUUID()}`) {
    const url = normalizeUrl(input.url);
    if (!url) throw new Error("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u7F51\u5740");
    if (url.length > 2048) throw new Error("\u7F51\u5740\u8FC7\u957F\uFF0C\u65E0\u6CD5\u540C\u6B65\u4FDD\u5B58");
    const rawIcon = typeof input.icon === "string" ? input.icon.trim() : "";
    const icon2 = sanitizeRemoteUrl(rawIcon, true);
    if (rawIcon && !icon2) throw new Error("\u56FE\u6807\u7F51\u5740\u5FC5\u987B\u4EE5 https:// \u6216 data:image/ \u5F00\u5934");
    if (icon2.startsWith("data:") && icon2.length > MAX_INLINE_ICON_LENGTH) {
      throw new Error("\u5185\u5D4C\u56FE\u6807\u8FC7\u5927\uFF0C\u8BF7\u6539\u7528\u56FE\u6807\u7F51\u5740");
    }
    if (icon2.startsWith("https:") && icon2.length > 2048) {
      throw new Error("\u56FE\u6807\u7F51\u5740\u8FC7\u957F\uFF0C\u65E0\u6CD5\u540C\u6B65\u4FDD\u5B58");
    }
    const folder = requireFolder(state.folders, input.folder);
    return {
      id,
      url,
      folder,
      name: cleanText(input.name, 160) || new URL(url).hostname,
      icon: icon2,
      order: state.bookmarks.filter((bookmark) => bookmark.folder === folder && String(bookmark.id) !== String(id)).length
    };
  }
  function normalizeFolderOrder(bookmarks, folder) {
    bookmarks.filter((bookmark) => bookmark.folder === folder).sort(compareBookmarks).forEach((bookmark, index) => {
      bookmark.order = index;
    });
  }
  function bumpWallpaperVersion(value) {
    return value.replace(/\d+$/, (digits) => String(Number(digits) + 1));
  }
  var ALL_CHANGES, hasStoredMedia, missingFolder, checkName, AppStore, RECENT_SEARCH_BUDGET, RECENT_SEARCH_LIMIT, appStore;
  var init_store = __esm({
    "src/core/store.ts"() {
      "use strict";
      init_backup();
      init_bookmark_storage();
      init_storage();
      init_media_store();
      init_coordinator();
      init_utils();
      ALL_CHANGES = [
        "bookmarks",
        "folders",
        "recentSearches",
        "lastBackupPrompt",
        "nextBackupReminder",
        "settings.appearance",
        "settings.wallpaper",
        "settings.layout"
      ];
      hasStoredMedia = async (kind) => Boolean(await mediaStore.get(kind));
      missingFolder = () => new Error("\u76EE\u6807\u6587\u4EF6\u5939\u5DF2\u88AB\u5220\u9664\u6216\u91CD\u547D\u540D\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9");
      checkName = (name) => {
        if (name === "\u4E66\u7B7E" || name === ROOT_FOLDER) throw new Error("\u201C\u4E66\u7B7E\u201D\u548C\u201C\u5168\u90E8\u201D\u662F\u4FDD\u7559\u540D\u79F0\uFF0C\u8BF7\u6362\u4E00\u4E2A\u540D\u79F0");
      };
      AppStore = class extends EventTarget {
        constructor(hasMedia = hasStoredMedia) {
          super();
          this.hasMedia = hasMedia;
        }
        hasMedia;
        stateValue = initialState();
        initialized = null;
        listening = false;
        reloadQueued = false;
        reloadSync = false;
        retryTimer;
        retryCount = 0;
        hasSnapshot = false;
        warning = "";
        get state() {
          return this.stateValue;
        }
        init() {
          if (!this.listening) {
            this.listening = true;
            onStorageChanged(this.queueReload);
          }
          this.initialized ??= exclusive(async (device) => {
            const stored = await storageGet(null);
            const synced = isRecord(stored.settings) ? stored.settings : {};
            const wallpaper = device.wallpaper ?? await this.adoptSyncedWallpaper(synced.wallpaper);
            try {
              this.stateValue = this.read(stored, wallpaper);
              await this.cacheBookmarks(this.stateValue);
            } catch (error) {
              this.stateValue.settings = sanitizeSettings({ ...synced, wallpaper });
              this.stateValue.recentSearches = normalizeRecentSearches(stored.recentSearches);
              const cache = await chrome.storage.session?.get("lastGoodBookmarks").catch(() => null);
              if (Array.isArray(cache?.lastGoodBookmarks?.bookmarks)) {
                this.stateValue.bookmarks = sanitizeBookmarks(cache.lastGoodBookmarks.bookmarks);
                this.stateValue.folders = normalizeFolders(cache.lastGoodBookmarks.folders, this.stateValue.bookmarks);
                this.hasSnapshot = true;
              }
              this.report(error);
            }
            this.emit(ALL_CHANGES);
          });
          this.initialized.catch(() => {
            this.initialized = null;
          });
          return this.initialized;
        }
        async updateSettings(section, patch) {
          await this.commit((draft) => {
            draft.settings = sanitizeSettings({
              ...draft.settings,
              [section]: { ...draft.settings[section], ...patch }
            });
          }, ["settings"], [`settings.${section}`]);
        }
        async addFolder(value) {
          const name = cleanText(value, 80);
          checkName(name);
          let added = false;
          await this.commit((draft) => {
            if (!name || draft.folders.includes(name)) return false;
            draft.folders.push(name);
            added = true;
          }, ["folders"]);
          return added;
        }
        async renameFolder(from, to) {
          const name = cleanText(to, 80);
          checkName(name);
          let renamed = false;
          await this.commit((draft) => {
            if (!draft.folders.includes(from)) throw missingFolder();
            if (!name || from === ROOT_FOLDER || name !== from && draft.folders.includes(name)) return false;
            draft.folders = draft.folders.map((folder) => folder === from ? name : folder);
            draft.bookmarks.forEach((bookmark) => {
              if (bookmark.folder === from) bookmark.folder = name;
            });
            renumberFolders(draft.bookmarks);
            renamed = true;
          }, ["folders", "bookmarks"]);
          return renamed;
        }
        async deleteFolder(folder) {
          if (folder === ROOT_FOLDER) return;
          await this.commit((draft) => {
            draft.folders = draft.folders.filter((item) => item !== folder);
            draft.bookmarks.forEach((bookmark) => {
              if (bookmark.folder === folder) bookmark.folder = ROOT_FOLDER;
            });
            renumberFolders(draft.bookmarks);
          }, ["folders", "bookmarks"]);
        }
        async addBookmark(input) {
          let bookmark = null;
          await this.commit((draft) => {
            bookmark = normalizeBookmarkInput(input, draft);
            draft.bookmarks.push(bookmark);
            if (!draft.lastBackupPrompt) draft.lastBackupPrompt = Date.now();
          }, ["bookmarks", "lastBackupPrompt"]);
          return bookmark;
        }
        async updateBookmark(id, input) {
          await this.commit((draft) => {
            const index = draft.bookmarks.findIndex((bookmark) => String(bookmark.id) === String(id));
            if (index < 0) throw new Error("\u627E\u4E0D\u5230\u8BE5\u4E66\u7B7E");
            const previous = draft.bookmarks[index];
            const next = normalizeBookmarkInput(input, draft, previous.id);
            next.order = previous.folder === next.folder ? previous.order : draft.bookmarks.filter((bookmark) => bookmark.folder === next.folder).length;
            draft.bookmarks[index] = next;
            renumberFolders(draft.bookmarks);
          }, ["bookmarks"]);
        }
        async deleteBookmark(id) {
          await this.commit((draft) => {
            draft.bookmarks = draft.bookmarks.filter((bookmark) => String(bookmark.id) !== String(id));
            renumberFolders(draft.bookmarks);
          }, ["bookmarks"]);
        }
        async moveBookmark(id, targetFolder, targetId) {
          await this.commit((draft) => {
            const bookmark = draft.bookmarks.find((item) => String(item.id) === String(id));
            if (!bookmark) throw new Error("\u627E\u4E0D\u5230\u62D6\u52A8\u7684\u4E66\u7B7E");
            const destination = requireFolder(draft.folders, targetFolder);
            const source = bookmark.folder;
            bookmark.folder = destination;
            const destinationList = draft.bookmarks.filter((item) => item.folder === destination && String(item.id) !== String(id)).sort(compareBookmarks);
            const foundIndex = targetId === void 0 ? destinationList.length : destinationList.findIndex((item) => String(item.id) === String(targetId));
            const targetIndex = foundIndex < 0 ? destinationList.length : foundIndex;
            destinationList.splice(targetIndex, 0, bookmark);
            destinationList.forEach((item, index) => {
              item.order = index;
            });
            if (source !== destination) normalizeFolderOrder(draft.bookmarks, source);
          }, ["bookmarks"]);
        }
        async removeRecentSearch(query) {
          await this.commit((draft) => {
            draft.recentSearches = draft.recentSearches.filter((item) => item !== query);
          }, ["recentSearches"]);
        }
        async saveRecentSearch(query) {
          const value = cleanText(query, 200);
          if (!value) return;
          await this.commit((draft) => {
            if (!draft.settings.layout.saveSearches) return false;
            draft.recentSearches = fitRecentSearches([value, ...draft.recentSearches.filter((item) => item !== value)]);
          }, ["recentSearches"]);
        }
        async setLastBackupPrompt(value = Date.now()) {
          await this.commit((draft) => {
            draft.lastBackupPrompt = value;
            draft.nextBackupReminder = 0;
          }, ["lastBackupPrompt", "nextBackupReminder"]);
        }
        async snoozeBackup() {
          await this.commit((draft) => {
            draft.nextBackupReminder = Date.now() + 864e5;
          }, ["nextBackupReminder"]);
        }
        /** Capture settings and both Blobs under the same lock, encode them after release. */
        snapshot(includeMedia) {
          return exclusive(async ({ wallpaper }) => {
            const stored = await storageGet(null);
            let state;
            try {
              state = this.read(stored, wallpaper);
            } catch (error) {
              if (includeMedia || !this.hasSnapshot) throw error;
              return { state: structuredClone(this.stateValue), media: void 0, recovered: true };
            }
            return { state, media: includeMedia ? await mediaStore.snapshot() : void 0 };
          });
        }
        replaceImportedData(next, media) {
          return exclusive(async ({ wallpaper }) => {
            checkFolders(next.folders);
            const stored = await storageGet(null);
            const encoded = encodeBookmarks(next.bookmarks);
            const state = { ...next, recentSearches: fitRecentSearches(next.recentSearches) };
            const save = (id) => storageSet({
              ...encoded.values,
              folders: state.folders,
              settings: syncedSettings(state.settings),
              recentSearches: state.recentSearches,
              lastBackupPrompt: state.lastBackupPrompt,
              nextBackupReminder: 0,
              importCommit: id
            });
            if (media) {
              const previous = wallpaper ?? this.state.settings.wallpaper;
              if (state.settings.wallpaper.value && state.settings.wallpaper.value === previous.value) {
                state.settings = {
                  ...state.settings,
                  wallpaper: { ...state.settings.wallpaper, value: bumpWallpaperVersion(state.settings.wallpaper.value) }
                };
              }
              await changeMedia(previous, state.settings.wallpaper, media, "import", save);
            } else {
              state.settings = { ...state.settings, wallpaper: wallpaper ?? this.state.settings.wallpaper };
              await save(crypto.randomUUID());
            }
            await this.cleanChunks(stored, encoded.count);
            await this.publish(state);
          });
        }
        reset() {
          return exclusive(async ({ wallpaper }) => {
            const state = initialState();
            await changeMedia(
              wallpaper ?? this.state.settings.wallpaper,
              state.settings.wallpaper,
              { image: null, video: null },
              "reset",
              storageClear
            );
            if (!this.hasSnapshot) await this.cacheBookmarks(state);
            await this.publish(state);
          });
        }
        replaceWallpaper(patch, media) {
          return exclusive(async ({ wallpaper }) => {
            const previous = wallpaper ?? this.state.settings.wallpaper;
            const next = sanitizeSettings({ wallpaper: { ...previous, ...patch } }).wallpaper;
            if (next.value && next.value === previous.value) next.value = bumpWallpaperVersion(next.value);
            await changeMedia(previous, next, media, "wallpaper");
            this.publishWallpaper(next);
          });
        }
        read(stored, wallpaper = this.state.settings.wallpaper) {
          const bookmarks = sanitizeBookmarks(decodeBookmarks(stored));
          const synced = isRecord(stored.settings) ? stored.settings : {};
          return {
            bookmarks,
            folders: normalizeFolders(stored.folders, bookmarks),
            settings: sanitizeSettings({ ...synced, wallpaper }),
            recentSearches: normalizeRecentSearches(stored.recentSearches),
            lastBackupPrompt: finiteNumber(stored.lastBackupPrompt, 0),
            nextBackupReminder: finiteNumber(stored.nextBackupReminder, 0)
          };
        }
        async adoptSyncedWallpaper(value) {
          const wallpaper = sanitizeSettings({ wallpaper: value }).wallpaper;
          const kind = wallpaper.type === "video" ? "video" : wallpaper.type === "local" ? "image" : null;
          try {
            if (kind && !await this.hasMedia(kind)) {
              Object.assign(wallpaper, { type: "gradient", value: "", framing: DEFAULT_SETTINGS.wallpaper.framing });
            }
            await localSet({ wallpaper });
          } catch {
            this.warning = "\u65E0\u6CD5\u8BFB\u53D6\u6216\u8FC1\u79FB\u672C\u673A\u58C1\u7EB8\uFF0C\u5C06\u5728\u4E0B\u6B21\u6253\u5F00\u65F6\u91CD\u8BD5";
          }
          return wallpaper;
        }
        /** A complete, session-only copy survives a tab closing, never a browser restart. */
        async cacheBookmarks(state) {
          this.hasSnapshot = state.bookmarks.length > 0 || state.folders.length > 1;
          const session = chrome.storage.session;
          if (!session) return;
          try {
            if (this.hasSnapshot) {
              const lastGoodBookmarks = { bookmarks: state.bookmarks, folders: state.folders };
              await session.set({ lastGoodBookmarks });
            } else {
              await session.remove("lastGoodBookmarks");
            }
          } catch {
          }
        }
        async publish(next) {
          clearTimeout(this.retryTimer);
          this.warning = "";
          this.retryCount = 0;
          const changes = diff(this.stateValue, next);
          if (changes.includes("bookmarks") || changes.includes("folders")) await this.cacheBookmarks(next);
          this.stateValue = next;
          if (changes.length) this.emit(changes);
        }
        publishWallpaper(wallpaper) {
          if (JSON.stringify(this.state.settings.wallpaper) === JSON.stringify(wallpaper)) return;
          this.stateValue = { ...this.stateValue, settings: { ...this.state.settings, wallpaper } };
          this.emit(["settings.wallpaper"]);
        }
        report(error) {
          const message = error instanceof Error ? error.message : "\u540C\u6B65\u8BFB\u53D6\u5931\u8D25";
          if (message !== this.warning) {
            this.warning = message;
            this.dispatchEvent(new CustomEvent("warning", { detail: message }));
          }
          if (this.retryCount < 3) {
            clearTimeout(this.retryTimer);
            this.retryTimer = setTimeout(() => this.queueReload("sync", []), 500 * 2 ** this.retryCount++);
          }
        }
        queueReload = (area, keys) => {
          if (area === "local" && keys.length && !keys.includes("wallpaper") && !keys.includes("pendingMedia")) return;
          this.reloadSync ||= area === "sync";
          if (this.reloadQueued) return;
          this.reloadQueued = true;
          let started = false;
          void exclusive(async ({ wallpaper }) => {
            started = true;
            const full = this.reloadSync;
            this.reloadSync = this.reloadQueued = false;
            if (full) await this.publish(this.read(await storageGet(null), wallpaper));
            else this.publishWallpaper(sanitizeSettings({ wallpaper: wallpaper ?? this.state.settings.wallpaper }).wallpaper);
          }).catch((error) => {
            if (!started) this.reloadQueued = false;
            this.report(error);
          });
        };
        commit(mutator, keys, changes = keys) {
          return exclusive(async ({ wallpaper }) => {
            if (changes.includes("settings.wallpaper")) {
              const draft2 = { ...this.stateValue, settings: { ...this.state.settings, wallpaper: wallpaper ?? this.state.settings.wallpaper } };
              if (mutator(draft2) === false) return;
              await localSet({ wallpaper: draft2.settings.wallpaper });
              this.publishWallpaper(draft2.settings.wallpaper);
              return;
            }
            const stored = await storageGet(null);
            const draft = this.read(stored, wallpaper);
            if (mutator(draft) === false) {
              await this.publish(draft);
              return;
            }
            const values = {};
            let count;
            for (const key of keys) {
              if (key === "settings") values.settings = syncedSettings(draft.settings);
              else if (key === "bookmarks") {
                const encoded = encodeBookmarks(draft.bookmarks);
                Object.assign(values, encoded.values);
                count = encoded.count;
              } else {
                if (key === "folders") checkFolders(draft.folders);
                values[key] = draft[key];
              }
            }
            for (const key of Object.keys(values)) {
              if (key.startsWith("bookmarks.")) {
                if (sameChunk(stored[key], values[key])) delete values[key];
              } else if (JSON.stringify(stored[key]) === JSON.stringify(values[key])) delete values[key];
            }
            if (Object.keys(values).length) await storageSet(values);
            if (count !== void 0) await this.cleanChunks(stored, count);
            await this.publish(draft);
          });
        }
        async cleanChunks(stored, count) {
          const stale = staleBookmarkKeys(stored, count);
          if (stale.length) await storageRemove(stale).catch(() => void 0);
        }
        emit(changes) {
          this.dispatchEvent(new CustomEvent("change", { detail: { state: this.stateValue, changes } }));
        }
      };
      RECENT_SEARCH_BUDGET = 7600;
      RECENT_SEARCH_LIMIT = 20;
      appStore = new AppStore();
    }
  });

  // src/core/chrome-fallback.ts
  function installChromeFallback() {
    if (globalThis.chrome?.storage?.sync) return;
    const syncKey = "infinity-preview-sync";
    const localKey = "infinity-preview-local";
    const area = (key) => {
      const read = () => JSON.parse(localStorage.getItem(key) || "{}");
      const write = (values) => localStorage.setItem(key, JSON.stringify(values));
      return {
        async get(keys) {
          const values = read();
          if (keys === null || keys === void 0) return values;
          if (typeof keys === "string") return { [keys]: values[keys] };
          if (Array.isArray(keys)) return Object.fromEntries(keys.map((name) => [name, values[name]]));
          return {};
        },
        async set(next) {
          write({ ...read(), ...next });
        },
        async remove(keys) {
          const values = read();
          (Array.isArray(keys) ? keys : [keys]).forEach((name) => delete values[name]);
          write(values);
        },
        async clear() {
          localStorage.removeItem(key);
        },
        async getBytesInUse() {
          return new TextEncoder().encode(localStorage.getItem(key) ?? "").length;
        }
      };
    };
    globalThis.chrome = {
      runtime: { id: "preview", getURL: (path) => new URL(path, location.href).href },
      storage: {
        sync: area(syncKey),
        local: area(localKey),
        // Other preview tabs writing to localStorage stand in for other tabs and devices.
        onChanged: {
          addListener(listener) {
            window.addEventListener("storage", (event) => {
              if (event.key === syncKey) listener({}, "sync");
              else if (event.key === localKey) listener({}, "local");
            });
          }
        }
      },
      tabs: {
        query: async () => [],
        update: async () => void 0,
        create: async ({ url }) => {
          if (url) window.open(url, "_blank", "noopener");
        }
      },
      windows: { update: async () => void 0 },
      downloads: { search: async () => [], show: () => void 0 },
      history: { search: async () => [] }
    };
  }
  var init_chrome_fallback = __esm({
    "src/core/chrome-fallback.ts"() {
      "use strict";
    }
  });

  // src/core/wallpaper-service.ts
  async function useOnlineWallpaper() {
    let blob;
    try {
      const response = await fetch(`${ONLINE_WALLPAPER}?t=${Date.now()}`, {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(ONLINE_TIMEOUT_MS)
      });
      if (!response.ok) throw new Error(`\u5728\u7EBF\u58C1\u7EB8\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528\uFF08${response.status}\uFF09`);
      if (Number(response.headers.get("content-length")) > MAX_ONLINE_BYTES) {
        await response.body?.cancel();
        throw new Error("\u5728\u7EBF\u58C1\u7EB8\u8FC7\u5927\uFF0C\u5DF2\u653E\u5F03\u4E0B\u8F7D");
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("\u5728\u7EBF\u58C1\u7EB8\u4E3A\u7A7A");
      const parts = [];
      let bytes = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_ONLINE_BYTES) {
          await reader.cancel();
          throw new Error("\u5728\u7EBF\u58C1\u7EB8\u8FC7\u5927\uFF0C\u5DF2\u653E\u5F03\u4E0B\u8F7D");
        }
        parts.push(value);
      }
      blob = new Blob(parts, { type: response.headers.get("content-type") ?? "" });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") throw new Error("\u5728\u7EBF\u58C1\u7EB8\u670D\u52A1\u54CD\u5E94\u8D85\u65F6\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5");
      if (error instanceof TypeError) throw new Error("\u65E0\u6CD5\u8FDE\u63A5\u5728\u7EBF\u58C1\u7EB8\u670D\u52A1\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC");
      throw error;
    }
    if (!blob.type.startsWith("image/")) throw new Error("\u5728\u7EBF\u58C1\u7EB8\u670D\u52A1\u8FD4\u56DE\u7684\u4E0D\u662F\u56FE\u7247");
    await validateLocalMedia(blob, "image");
    await storeWallpaper(blob, "image", "online");
  }
  function mediaKindOf(file) {
    if (file.type.startsWith("video/") || !file.type && VIDEO_EXTENSIONS.test(file.name)) return "video";
    if (file.type.startsWith("image/") || !file.type && (IMAGE_EXTENSIONS.test(file.name) || HEIC_EXTENSIONS.test(file.name))) return "image";
    return null;
  }
  async function useLocalWallpaper(file) {
    if (HEIC.test(file.type) || HEIC_EXTENSIONS.test(file.name)) {
      const isApple = /mac|iphone|ipad|ios/i.test(globalThis.navigator?.userAgentData?.platform ?? globalThis.navigator?.platform ?? "");
      throw new Error(isApple ? "Chrome \u65E0\u6CD5\u663E\u793A HEIC \u683C\u5F0F\u7684\u7167\u7247\u3002\u8BF7\u5728\u201C\u7167\u7247\u201D\u4E2D\u9009\u4E2D\u5B83\uFF0C\u6309 \u2318C \u590D\u5236\u540E\u5728\u8FD9\u91CC\u7C98\u8D34\uFF0C\u6216\u7528\u201C\u6587\u4EF6 \u2192 \u5BFC\u51FA\u201D\u5B58\u4E3A JPEG" : "Chrome \u65E0\u6CD5\u663E\u793A HEIC \u683C\u5F0F\u7684\u7167\u7247\uFF0C\u8BF7\u5148\u8F6C\u6362\u4E3A JPEG \u6216 PNG \u540E\u518D\u9009\u62E9");
    }
    const kind = mediaKindOf(file);
    if (!kind) throw new Error("\u8BF7\u9009\u62E9\u56FE\u7247\u6216\u89C6\u9891\u6587\u4EF6");
    await validateLocalMedia(file, kind);
    await storeWallpaper(file, kind, "local");
  }
  async function resetWallpaper() {
    const { type, value, blur, overlay, framing } = DEFAULT_SETTINGS.wallpaper;
    await appStore.replaceWallpaper({ type, value, blur, overlay, framing }, { image: null, video: null });
  }
  function wallpaperLabel(wallpaper) {
    if (wallpaper.type === "video") return "\u672C\u5730\u89C6\u9891";
    if (wallpaper.type === "local") return wallpaper.value.startsWith("online") ? "\u5728\u7EBF\u58C1\u7EB8" : "\u672C\u5730\u56FE\u7247";
    return "Twilight Bay";
  }
  async function storeWallpaper(blob, kind, source) {
    lastVersion = Math.max(Date.now(), lastVersion + 1);
    await appStore.replaceWallpaper({
      type: kind === "video" ? "video" : "local",
      value: `${source}-${lastVersion}`,
      framing: DEFAULT_SETTINGS.wallpaper.framing
    }, { image: kind === "image" ? blob : null, video: kind === "video" ? blob : null });
  }
  function backdropOf(data) {
    if (!data) return DEFAULT_BACKDROP;
    const ring = 4;
    const corners = Array.from({ length: 4 }, () => ({ a: 0, b: 0, n: 0 }));
    const all = { a: 0, b: 0, n: 0 };
    for (let y = 0; y < SAMPLE_SIZE; y += 1) {
      for (let x = 0; x < SAMPLE_SIZE; x += 1) {
        if (x >= ring && x < SAMPLE_SIZE - ring && y >= ring && y < SAMPLE_SIZE - ring) continue;
        const index = (y * SAMPLE_SIZE + x) * 4;
        const [a, b] = oklabAB(data[index], data[index + 1], data[index + 2]);
        const corner = corners[(y < SAMPLE_SIZE / 2 ? 0 : 2) + (x < SAMPLE_SIZE / 2 ? 0 : 1)];
        corner.a += a;
        corner.b += b;
        corner.n += 1;
        all.a += a;
        all.b += b;
        all.n += 1;
      }
    }
    const [topLeft, topRight, bottomLeft, bottomRight] = corners.map((corner) => paleTint(corner, 0.9, 0.06));
    const base = paleTint(all, 0.955, 0.025);
    return [
      `radial-gradient(70% 70% at 0% 0%, ${topLeft}, transparent)`,
      `radial-gradient(70% 70% at 100% 0%, ${topRight}, transparent)`,
      `radial-gradient(70% 70% at 0% 100%, ${bottomLeft}, transparent)`,
      `radial-gradient(70% 70% at 100% 100%, ${bottomRight}, transparent)`,
      `linear-gradient(${base}, ${base})`
    ].join(", ");
  }
  function paleTint(total, lightness, maxChroma) {
    if (!total.n) return `oklch(${lightness} 0 0)`;
    const a = total.a / total.n;
    const b = total.b / total.n;
    const chroma = Math.min(maxChroma, Math.hypot(a, b) * 0.6);
    const hue = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    return `oklch(${lightness} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
  }
  function oklabAB(red, green, blue) {
    const linear = (value) => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    };
    const r = linear(red);
    const g = linear(green);
    const b = linear(blue);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
  }
  function samplePixels(source) {
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_SIZE;
    canvas.height = SAMPLE_SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    try {
      context.drawImage(source, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
      return context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
    } catch {
      return null;
    }
  }
  function toneOf(data) {
    if (!data) return "dark";
    let total = 0;
    for (let index = 0; index < data.length; index += 4) {
      total += (0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2]) / 255;
    }
    return total / (data.length / 4) > LIGHT_THRESHOLD ? "light" : "dark";
  }
  async function validateLocalMedia(file, kind) {
    const url = URL.createObjectURL(file);
    let video = null;
    try {
      if (kind === "image") {
        const image = new Image();
        image.src = url;
        await image.decode().catch(() => {
          throw new Error("\u56FE\u7247\u6587\u4EF6\u65E0\u6CD5\u89E3\u7801\uFF0C\u80CC\u666F\u6CA1\u6709\u66F4\u6539");
        });
        return;
      }
      video = document.createElement("video");
      video.preload = "auto";
      video.muted = true;
      video.playsInline = true;
      video.src = url;
      await waitForVideo(video);
      await video.play().catch(() => {
        throw new Error("\u89C6\u9891\u65E0\u6CD5\u64AD\u653E\uFF0C\u80CC\u666F\u6CA1\u6709\u66F4\u6539");
      });
    } finally {
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      URL.revokeObjectURL(url);
    }
  }
  async function waitForVideo(video) {
    const { promise, resolve, reject } = Promise.withResolvers();
    const done = new AbortController();
    const { signal } = done;
    video.addEventListener("canplay", () => resolve(), { signal });
    video.addEventListener("error", () => reject(new Error("\u89C6\u9891\u6587\u4EF6\u65E0\u6CD5\u89E3\u7801\uFF0C\u80CC\u666F\u6CA1\u6709\u66F4\u6539")), { signal });
    const timeout = window.setTimeout(() => reject(new Error("\u8BFB\u53D6\u89C6\u9891\u8D85\u65F6\uFF0C\u80CC\u666F\u6CA1\u6709\u66F4\u6539")), 1e4);
    signal.addEventListener("abort", () => window.clearTimeout(timeout));
    video.load();
    try {
      await promise;
    } finally {
      done.abort();
    }
  }
  var ONLINE_WALLPAPER, ONLINE_TIMEOUT_MS, MAX_ONLINE_BYTES, SAMPLE_SIZE, LIGHT_THRESHOLD, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS, HEIC, HEIC_EXTENSIONS, lastVersion, SCENE_BACKDROP, DEFAULT_BACKDROP;
  var init_wallpaper_service = __esm({
    "src/core/wallpaper-service.ts"() {
      "use strict";
      init_backup();
      init_store();
      ONLINE_WALLPAPER = "https://www.dmoe.cc/random.php";
      ONLINE_TIMEOUT_MS = 2e4;
      MAX_ONLINE_BYTES = 40 * 1024 * 1024;
      SAMPLE_SIZE = 32;
      LIGHT_THRESHOLD = 0.58;
      IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|webp|avif|bmp|tiff?)$/i;
      VIDEO_EXTENSIONS = /\.(mp4|m4v|mov|webm|ogv)$/i;
      HEIC = /^image\/hei[cf]/i;
      HEIC_EXTENSIONS = /\.hei[cf]$/i;
      lastVersion = 0;
      SCENE_BACKDROP = [
        "radial-gradient(70% 70% at 0% 0%, oklch(0.9 0.045 275), transparent)",
        "radial-gradient(70% 70% at 100% 0%, oklch(0.9 0.04 285), transparent)",
        "radial-gradient(70% 70% at 0% 100%, oklch(0.9 0.05 320), transparent)",
        "radial-gradient(70% 70% at 100% 100%, oklch(0.91 0.05 345), transparent)",
        "linear-gradient(oklch(0.955 0.02 300), oklch(0.955 0.02 300))"
      ].join(", ");
      DEFAULT_BACKDROP = "linear-gradient(oklch(0.955 0.01 260), oklch(0.955 0.01 260))";
    }
  });

  // src/core/backup-service.ts
  var VERSION, PART, BackupService, backupService;
  var init_backup_service = __esm({
    "src/core/backup-service.ts"() {
      "use strict";
      init_backup();
      init_bookmark_storage();
      init_media_store();
      init_store();
      init_wallpaper_service();
      VERSION = "2.0";
      PART = 3 * 1024 * 1024;
      BackupService = class {
        async prepare(value) {
          if (!isRecord(value) || !isRecord(value.data)) throw new Error("\u5907\u4EFD\u6587\u4EF6\u683C\u5F0F\u65E0\u6548");
          if (value.version !== VERSION) throw new Error(`\u53EA\u652F\u6301 ${VERSION} \u683C\u5F0F\u7684\u5907\u4EFD\uFF08\u8FD9\u4E2A\u6587\u4EF6\u662F ${String(value.version ?? "\u672A\u77E5")}\uFF09`);
          if (!Array.isArray(value.data.bookmarks)) throw new Error("\u5907\u4EFD\u7F3A\u5C11\u6709\u6548\u7684\u4E66\u7B7E\u5217\u8868\uFF0C\u539F\u6570\u636E\u672A\u66F4\u6539");
          const state = sanitizeImportedData(value.data);
          checkFolders(state.folders);
          encodeBookmarks(state.bookmarks);
          const dropped = value.data.bookmarks.length - state.bookmarks.length;
          if (dropped && !state.bookmarks.length) throw new Error("\u5907\u4EFD\u4E2D\u6CA1\u6709\u53EF\u7528\u7684\u4E66\u7B7E\uFF0C\u539F\u6570\u636E\u672A\u66F4\u6539");
          state.lastBackupPrompt = Date.now();
          const wallpaper = state.settings.wallpaper;
          const selected = wallpaper.type === "video" ? "video" : wallpaper.type === "local" ? "image" : null;
          let media;
          if (Object.hasOwn(value, "localMedia")) {
            if (!isRecord(value.localMedia)) throw new Error("\u5907\u4EFD\u4E2D\u7684\u58C1\u7EB8\u6570\u636E\u683C\u5F0F\u65E0\u6548");
            if (!Object.hasOwn(value.localMedia, "image") && !Object.hasOwn(value.localMedia, "video")) {
              throw new Error("\u5907\u4EFD\u7F3A\u5C11\u58C1\u7EB8\u6570\u636E\uFF0C\u539F\u6570\u636E\u672A\u66F4\u6539");
            }
            media = { image: null, video: null };
            for (const kind of ["image", "video"]) {
              const data = value.localMedia[kind];
              if (data == null) continue;
              const blob = dataUrlToBlob(data);
              if (!blob || !blob.size || blob.type !== "application/octet-stream" && !blob.type.startsWith(kind + "/")) {
                throw new Error("\u5907\u4EFD\u4E2D\u7684\u58C1\u7EB8\u6587\u4EF6\u65E0\u6548\uFF0C\u539F\u6570\u636E\u672A\u66F4\u6539");
              }
              await validateLocalMedia(blob, kind);
              media[kind] = blob;
            }
          }
          if (selected && !media?.[selected]) throw new Error("\u5907\u4EFD\u7F3A\u5C11\u6240\u9009\u58C1\u7EB8\u6587\u4EF6\uFF0C\u539F\u6570\u636E\u672A\u66F4\u6539");
          if (selected) wallpaper.value = `${wallpaper.value.startsWith("online") ? "online" : "local"}-${Date.now()}`;
          return { state, media, dropped };
        }
        async read(file) {
          try {
            return JSON.parse(await file.text());
          } catch {
            throw new Error("\u65E0\u6CD5\u8BFB\u53D6 JSON \u5907\u4EFD\u6587\u4EF6\uFF0C\u8BF7\u68C0\u67E5\u6587\u4EF6\u683C\u5F0F\u548C\u5927\u5C0F");
          }
        }
        async exportBlob(includeMedia) {
          const { state, media, recovered } = await appStore.snapshot(includeMedia);
          state.lastBackupPrompt = 0;
          delete state.nextBackupReminder;
          if (!media) state.settings.wallpaper = DEFAULT_SETTINGS.wallpaper;
          const selected = state.settings.wallpaper.type;
          if (media && (selected === "video" && !media.video || selected === "local" && !media.image)) {
            throw new Error("\u627E\u4E0D\u5230\u5F53\u524D\u58C1\u7EB8\uFF0C\u8BF7\u9009\u62E9\u4E0D\u542B\u58C1\u7EB8\u7684\u5907\u4EFD");
          }
          const head = JSON.stringify({ version: VERSION, exportDate: (/* @__PURE__ */ new Date()).toISOString(), data: state });
          if (!media) return { blob: new Blob([head], { type: "application/json" }), recovered };
          const parts = [head.slice(0, -1), ',"localMedia":{'];
          for (const kind of ["image", "video"]) {
            parts.push(kind === "image" ? '"image":' : ',"video":');
            const blob = media[kind];
            if (!blob) {
              parts.push("null");
              continue;
            }
            parts.push(JSON.stringify("data:" + (blob.type || "application/octet-stream") + ";base64,").slice(0, -1));
            for (let i = 0; i < blob.size; i += PART) {
              const url = await blobToDataUrl(blob.slice(i, i + PART));
              parts.push(new Blob([url.slice(url.indexOf(",") + 1)]));
            }
            parts.push('"');
          }
          parts.push("}}");
          return { blob: new Blob(parts, { type: "application/json" }) };
        }
        async createBackup(includeMedia = true) {
          const { blob, recovered } = await this.exportBlob(includeMedia);
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = `infinity-newtab-${recovered ? "recovery" : "backup"}-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
          anchor.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 6e4);
          if (!recovered) await appStore.setLastBackupPrompt();
        }
      };
      backupService = new BackupService();
    }
  });

  // src/components/base.ts
  var StoreElement;
  var init_base = __esm({
    "src/components/base.ts"() {
      "use strict";
      init_store();
      StoreElement = class extends HTMLElement {
        observedChanges = null;
        onStoreChange = (event) => {
          const changes = event.detail?.changes;
          if (this.observedChanges && changes && !changes.some((change) => this.observedChanges?.includes(change))) return;
          this.handleStoreChange(changes);
        };
        connectedCallback() {
          appStore.addEventListener("change", this.onStoreChange);
          this.render();
        }
        disconnectedCallback() {
          appStore.removeEventListener("change", this.onStoreChange);
        }
        handleStoreChange(_changes) {
          this.render();
        }
      };
    }
  });

  // src/components/ui-layer.ts
  function hasOpenLayer() {
    return document.querySelector(OPEN_OVERLAY) !== null;
  }
  function removeAfterExit(element) {
    element.inert = true;
    element.setAttribute("aria-hidden", "true");
    const running = element.getAnimations({ subtree: true });
    if (!running.length) {
      element.remove();
      return;
    }
    void Promise.allSettled(running.map((animation) => animation.finished)).then(() => element.remove());
  }
  function openModal(options) {
    return new Promise((resolve) => {
      const titleId = `modal-title-${++modalCount}`;
      const dialog = document.createElement("dialog");
      dialog.className = "modal glass-panel";
      if (!options.input) dialog.setAttribute("role", "alertdialog");
      dialog.setAttribute("aria-labelledby", titleId);
      dialog.setAttribute("closedby", "any");
      const cancelFocus = options.danger ? "autofocus" : "";
      const submitFocus = !options.danger && !options.input ? "autofocus" : "";
      dialog.innerHTML = `
            <form method="dialog">
                <h1 class="modal-title" id="${titleId}">${escapeHtml(options.title)}</h1>
                ${options.body ? `<p class="modal-body">${escapeHtml(options.body)}</p>` : ""}
                ${options.input ? `<label class="field"><span>${escapeHtml(options.input.label)}</span><input name="value" type="text" autocomplete="off" autofocus maxlength="${options.input.maxLength ?? 80}" placeholder="${escapeHtml(options.input.placeholder ?? "")}" value="${escapeHtml(options.input.value ?? "")}"></label>` : ""}
                <footer class="modal-actions">
                    <button class="pill-button" type="button" value="cancel" ${cancelFocus}>${escapeHtml(options.cancelText ?? "\u53D6\u6D88")}</button>
                    <button class="pill-button ${options.danger ? "danger" : "primary"}" type="submit" value="confirm" ${submitFocus}>${escapeHtml(options.confirmText ?? "\u786E\u5B9A")}</button>
                </footer>
            </form>`;
      const input = dialog.querySelector('input[name="value"]');
      dialog.querySelector('[value="cancel"]').addEventListener("click", () => dialog.close("cancel"));
      dialog.addEventListener("close", () => {
        const confirmed = dialog.returnValue === "confirm";
        resolve(confirmed ? input ? input.value.trim() : "" : null);
        removeAfterExit(dialog);
      }, { once: true });
      document.body.append(dialog);
      dialog.showModal();
      input?.select();
    });
  }
  async function confirmAction(options) {
    return await openModal(options) !== null;
  }
  async function promptText(title, input, confirmText = "\u4FDD\u5B58") {
    const value = await openModal({ title, input, confirmText });
    return value || null;
  }
  function notify(message, kind = "info", timeout = kind === "error" ? 7e3 : 3200) {
    let region = document.querySelector(".toast-region");
    if (!region) {
      region = document.createElement("div");
      region.className = "toast-region";
      region.popover = "manual";
      region.setAttribute("role", "region");
      region.setAttribute("aria-label", "\u901A\u77E5");
      document.body.append(region);
    }
    if (!watchingDialogs) {
      watchingDialogs = true;
      document.addEventListener("close", () => {
        const toastRegion = document.querySelector(".toast-region");
        if (toastRegion) toastRegion.dataset.raised = "";
      }, { capture: true });
    }
    const toast = document.createElement("div");
    toast.className = `toast glass-panel app-notice is-${kind}`;
    toast.textContent = message;
    region.append(toast);
    raise(region);
    document.ariaNotify(message, { priority: kind === "error" ? "high" : "normal" });
    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      const remove = () => {
        toast.remove();
        if (!region.childElementCount && region.matches(":popover-open")) region.hidePopover();
      };
      toast.addEventListener("transitionend", remove, { once: true });
      window.setTimeout(remove, 260);
    }, timeout);
  }
  function raise(region) {
    const dialogs = [...document.querySelectorAll("dialog:modal")];
    if (!region.matches(":popover-open")) {
      region.showPopover();
      region.dataset.raised = dialogs.length ? "true" : "";
      return;
    }
    if (dialogs.some((dialog) => region.compareDocumentPosition(dialog) & Node.DOCUMENT_POSITION_FOLLOWING || !region.dataset.raised)) {
      region.hidePopover();
      region.showPopover();
    }
    region.dataset.raised = dialogs.length ? "true" : "";
  }
  function notifyError(error, fallback = "\u64CD\u4F5C\u5931\u8D25") {
    notify(error instanceof Error && error.message ? error.message : fallback, "error");
  }
  function openMenu(items, at, label) {
    const menu = document.createElement("div");
    menu.className = "context-menu glass-panel";
    menu.popover = "auto";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", label);
    menu.innerHTML = menuMarkup(items);
    menu.querySelector("button")?.setAttribute("autofocus", "");
    document.body.append(menu);
    const source = at instanceof HTMLElement ? at : null;
    menu.showPopover(source ? { source } : void 0);
    place(menu, at);
    if (source?.hasAttribute("aria-haspopup")) source.setAttribute("aria-expanded", "true");
    const listening = new AbortController();
    const close = () => {
      if (menu.matches(":popover-open")) menu.hidePopover();
    };
    menu.addEventListener("toggle", (event) => {
      if (event.newState !== "closed") return;
      listening.abort();
      if (source?.hasAttribute("aria-haspopup")) source.setAttribute("aria-expanded", "false");
      removeAfterExit(menu);
    }, { signal: listening.signal });
    window.addEventListener("blur", close, { signal: listening.signal });
    window.addEventListener("resize", close, { signal: listening.signal });
    menu.addEventListener("focusout", (event) => {
      if (!menu.contains(event.relatedTarget)) close();
    }, { signal: listening.signal });
    const buttons = [...menu.querySelectorAll("button")];
    buttons.forEach((button, index) => {
      button.tabIndex = index ? -1 : 0;
    });
    menu.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-index]");
      const item = button ? items[Number(button.dataset.index)] : null;
      if (!item || !("action" in item)) return;
      close();
      item.action();
    });
    menu.addEventListener("keydown", (event) => {
      if (event.key === "Tab") {
        close();
        return;
      }
      const index = buttons.indexOf(document.activeElement);
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      const jump = { Home: 0, End: buttons.length - 1 }[event.key];
      if (step === void 0 && jump === void 0) return;
      event.preventDefault();
      buttons[jump ?? (index + step + buttons.length) % buttons.length]?.focus();
    });
  }
  function menuMarkup(items) {
    const id = ++menuCount;
    let html = "";
    let inGroup = false;
    const endGroup = () => {
      if (inGroup) html += "</div>";
      inGroup = false;
    };
    items.forEach((item, index) => {
      if ("separator" in item) {
        endGroup();
        html += "<hr>";
      } else if ("heading" in item) {
        endGroup();
        html += `<div role="group" aria-labelledby="menu-heading-${id}-${index}"><span class="menu-heading" id="menu-heading-${id}-${index}" role="presentation">${escapeHtml(item.heading)}</span>`;
        inGroup = true;
      } else {
        html += `<button type="button" role="menuitem" data-index="${index}" class="${item.danger ? "danger" : ""}">${item.icon ? `<i aria-hidden="true">${item.icon}</i>` : "<i></i>"}<span>${escapeHtml(item.label)}</span></button>`;
      }
    });
    endGroup();
    return html;
  }
  function place(menu, at) {
    const anchor = at instanceof HTMLElement ? at.getBoundingClientRect() : null;
    const point = anchor ? { x: anchor.left, y: anchor.bottom + 6 } : at;
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const flipsLeft = point.x > innerWidth - width - 8;
    const flipsUp = point.y + height > innerHeight - 8;
    menu.style.left = `${Math.max(8, Math.min(point.x, innerWidth - width - 8))}px`;
    menu.style.top = `${flipsUp ? Math.max(8, point.y - height - (anchor ? anchor.height + 12 : 0)) : Math.max(8, point.y)}px`;
    menu.style.transformOrigin = `${flipsLeft ? "right" : "left"} ${flipsUp ? "bottom" : "top"}`;
  }
  function afterMotion(element, run) {
    requestAnimationFrame(() => {
      const running = element.getAnimations({ subtree: true }).filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
      if (!running.length) {
        run();
        return;
      }
      void Promise.all(running.map((animation) => animation.finished.catch(() => void 0))).then(run);
    });
  }
  var OPEN_OVERLAY, modalCount, menuCount, watchingDialogs;
  var init_ui_layer = __esm({
    "src/components/ui-layer.ts"() {
      "use strict";
      init_utils();
      OPEN_OVERLAY = "dialog:modal, .context-menu:popover-open";
      modalCount = 0;
      menuCount = 0;
      watchingDialogs = false;
    }
  });

  // src/components/backup-toast.ts
  var REMINDER_INTERVAL, BackupToast;
  var init_backup_toast = __esm({
    "src/components/backup-toast.ts"() {
      "use strict";
      init_backup_service();
      init_store();
      init_base();
      init_ui_layer();
      REMINDER_INTERVAL = 30 * 24 * 60 * 60 * 1e3;
      BackupToast = class extends StoreElement {
        observedChanges = ["lastBackupPrompt", "nextBackupReminder", "bookmarks", "settings.layout"];
        busy = false;
        render() {
          const due = Date.now() - appStore.state.lastBackupPrompt >= REMINDER_INTERVAL;
          this.hidden = !due || Date.now() < (appStore.state.nextBackupReminder ?? 0) || !appStore.state.bookmarks.length || !appStore.state.settings.layout.backupReminder;
          if (this.hidden) {
            this.replaceChildren();
            return;
          }
          if (this.querySelector(".backup-toast")) return;
          this.innerHTML = `
            <div class="backup-toast glass-panel" role="status">
                <span>\u8BE5\u5907\u4EFD\u4E66\u7B7E\u4E86\uFF0C\u5BFC\u51FA\u4E00\u4EFD\u66F4\u5B89\u5FC3</span>
                <div class="backup-actions">
                    <button class="pill-button backup-later" type="button">\u7A0D\u540E</button>
                    <button class="pill-button primary backup-now" type="button">\u7ACB\u5373\u5BFC\u51FA</button>
                </div>
            </div>
        `;
          this.querySelector(".backup-now")?.addEventListener("click", () => void this.finish(true));
          this.querySelector(".backup-later")?.addEventListener("click", () => void this.finish(false));
        }
        async finish(exportNow) {
          if (this.busy) return;
          this.busy = true;
          const active = this.querySelector(exportNow ? ".backup-now" : ".backup-later");
          const buttons = [...this.querySelectorAll("button")];
          buttons.forEach((button) => button.setAttribute("aria-disabled", "true"));
          if (active) {
            active.classList.add("is-busy");
            active.setAttribute("aria-busy", "true");
          }
          try {
            if (exportNow) await backupService.createBackup();
            else await appStore.snoozeBackup();
          } catch (error) {
            notifyError(error, "\u5907\u4EFD\u5931\u8D25");
          } finally {
            this.busy = false;
            buttons.forEach((button) => button.removeAttribute("aria-disabled"));
            if (active) {
              active.classList.remove("is-busy");
              active.removeAttribute("aria-busy");
            }
          }
        }
      };
    }
  });

  // src/components/icons.ts
  var icon, solid, ICONS, SETTINGS_GLYPHS;
  var init_icons = __esm({
    "src/components/icons.ts"() {
      "use strict";
      icon = (paths) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
      solid = (paths) => `<svg class="icon icon-solid" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
      ICONS = {
        settings: icon('<path d="M10.02 4.87L10.45 2.73A9.4 9.4 0 0 1 13.55 2.73L13.98 4.87A7.4 7.4 0 0 1 15.64 5.56L17.46 4.35A9.4 9.4 0 0 1 19.65 6.54L18.44 8.36A7.4 7.4 0 0 1 19.13 10.02L21.27 10.45A9.4 9.4 0 0 1 21.27 13.55L19.13 13.98A7.4 7.4 0 0 1 18.44 15.64L19.65 17.46A9.4 9.4 0 0 1 17.46 19.65L15.64 18.44A7.4 7.4 0 0 1 13.98 19.13L13.55 21.27A9.4 9.4 0 0 1 10.45 21.27L10.02 19.13A7.4 7.4 0 0 1 8.36 18.44L6.54 19.65A9.4 9.4 0 0 1 4.35 17.46L5.56 15.64A7.4 7.4 0 0 1 4.87 13.98L2.73 13.55A9.4 9.4 0 0 1 2.73 10.45L4.87 10.02A7.4 7.4 0 0 1 5.56 8.36L4.35 6.54A9.4 9.4 0 0 1 6.54 4.35L8.36 5.56A7.4 7.4 0 0 1 10.02 4.87Z"></path><circle cx="12" cy="12" r="3.1"></circle>'),
        shuffle: icon('<path d="M3 17h3.4c1.6 0 2.6-.7 3.5-2l4.2-6c.9-1.3 1.9-2 3.5-2H21"></path><path d="M3 7h3.4c1.6 0 2.6.7 3.5 2l.6.9M13.5 14.1l.6.9c.9 1.3 1.9 2 3.5 2H21"></path><path d="m18.5 4.5 2.5 2.5-2.5 2.5M18.5 14.5l2.5 2.5-2.5 2.5"></path>'),
        search: icon('<circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path>'),
        plus: icon('<path d="M12 5v14M5 12h14"></path>'),
        folderPlus: icon('<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2l2 2h7.8A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"></path><path d="M12 11v5M9.5 13.5h5"></path>'),
        more: icon('<circle cx="6" cy="12" r="1.2"></circle><circle cx="12" cy="12" r="1.2"></circle><circle cx="18" cy="12" r="1.2"></circle>'),
        edit: icon('<path d="M4 20h4L19 9l-4-4L4 16z"></path><path d="m13.5 6.5 4 4"></path>'),
        trash: icon('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"></path>'),
        open: icon('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></path>'),
        move: icon('<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2l2 2h7.8A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"></path><path d="M10 13.5h6M13.5 11l2.5 2.5-2.5 2.5"></path>'),
        arrowUp: icon('<path d="M12 19V5M6 11l6-6 6 6"></path>'),
        arrowDown: icon('<path d="M12 5v14M6 13l6 6 6-6"></path>'),
        toTop: icon('<path d="M5 4h14M12 20V9M6.5 14.5 12 9l5.5 5.5"></path>'),
        download: icon('<path d="M12 4v12M7 11l5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"></path>'),
        pause: solid('<rect x="6" y="4.5" width="4" height="15" rx="1.3"></rect><rect x="14" y="4.5" width="4" height="15" rx="1.3"></rect>'),
        play: solid('<path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"></path>'),
        speaker: icon('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"></path><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"></path>'),
        muted: icon('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"></path><path d="m16 9.5 5 5M21 9.5l-5 5"></path>'),
        battery: icon('<rect x="3" y="7.5" width="16" height="9" rx="2"></rect><path d="M21 11v2"></path>'),
        bolt: icon('<path d="m13 3-7 10h5l-1 8 7-10h-5z"></path>'),
        clock: icon('<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 2"></path>'),
        close: icon('<path d="M6 6l12 12M18 6 6 18"></path>')
      };
      SETTINGS_GLYPHS = {
        appearance: icon('<circle cx="12" cy="12" r="7.6"></circle><path class="icon-fill" d="M12 4.4a7.6 7.6 0 0 0 0 15.2z"></path>'),
        widgets: solid('<rect x="4.5" y="4.5" width="6.4" height="6.4" rx="1.8"></rect><rect x="13.1" y="4.5" width="6.4" height="6.4" rx="1.8"></rect><rect x="4.5" y="13.1" width="6.4" height="6.4" rx="1.8"></rect><rect x="13.1" y="13.1" width="6.4" height="6.4" rx="1.8"></rect>'),
        wallpaper: icon('<rect x="3.8" y="5.3" width="16.4" height="13.4" rx="2.8"></rect><path class="icon-fill" stroke="none" d="M5.6 16.9l4-4.9 2.9 3.2 2.1-2.2 3.8 3.9z"></path><circle class="icon-fill" stroke="none" cx="15.4" cy="9.4" r="1.5"></circle>'),
        data: icon('<path d="M3.8 12.6 6.2 6.5A2 2 0 0 1 8.1 5.2h7.8a2 2 0 0 1 1.9 1.3l2.4 6.1"></path><rect x="3.8" y="12.6" width="16.4" height="6.2" rx="2"></rect><circle class="icon-fill" stroke="none" cx="16.6" cy="15.7" r="1"></circle>')
      };
    }
  });

  // src/components/bookmark-actions.ts
  function folderLabel(folder) {
    return folder === ROOT_FOLDER ? "\u4E66\u7B7E" : folder === "\u4E66\u7B7E" ? "\u4E66\u7B7E\uFF08\u81EA\u5EFA\uFF09" : folder;
  }
  function findBookmark(id) {
    return appStore.state.bookmarks.find((item) => String(item.id) === String(id));
  }
  function bookmarksIn(folder) {
    return appStore.state.bookmarks.filter((bookmark) => bookmark.folder === folder).sort(compareBookmarks);
  }
  function bookmarkName(bookmark) {
    const name = cleanText(bookmark.name, 160);
    return name && !isAddressLike(name) ? name : siteLabel(new URL(bookmark.url).hostname);
  }
  function interceptExtensionLink(event, url) {
    if (event.defaultPrevented || new URL(url).protocol !== "chrome-extension:") return;
    event.preventDefault();
    void openInNewTab(url, event.ctrlKey || event.metaKey);
  }
  async function openInNewTab(url, background = false) {
    try {
      await chrome.tabs.create(background ? { url, active: false } : { url });
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  }
  function openBookmarkDialog(source, detail) {
    source.dispatchEvent(new CustomEvent("open-bookmark-dialog", { bubbles: true, composed: true, detail }));
  }
  function bookmarkMenu(source, bookmark, at) {
    const destinations = appStore.state.folders.filter((folder) => folder !== bookmark.folder);
    const siblings = bookmarksIn(bookmark.folder);
    const index = siblings.findIndex((item) => String(item.id) === String(bookmark.id));
    const name = bookmarkName(bookmark);
    const total = siblings.length;
    const reorder = [
      ...index > 0 ? [
        { label: "\u4E0A\u79FB", icon: ICONS.arrowUp, action: () => void moveBookmark(bookmark.id, bookmark.folder, siblings[index - 1].id, `\u201C${name}\u201D\u5DF2\u4E0A\u79FB\uFF0C\u73B0\u5728\u662F\u7B2C ${index} \u4E2A\uFF0C\u5171 ${total} \u4E2A`) },
        ...index > 1 ? [{ label: "\u79FB\u5230\u6700\u524D", icon: ICONS.toTop, action: () => void moveBookmark(bookmark.id, bookmark.folder, siblings[0].id, `\u201C${name}\u201D\u5DF2\u79FB\u5230\u6700\u524D`) }] : []
      ] : [],
      ...index >= 0 && index < siblings.length - 1 ? [{ label: "\u4E0B\u79FB", icon: ICONS.arrowDown, action: () => void moveBookmark(bookmark.id, bookmark.folder, siblings[index + 2]?.id, `\u201C${name}\u201D\u5DF2\u4E0B\u79FB\uFF0C\u73B0\u5728\u662F\u7B2C ${index + 2} \u4E2A\uFF0C\u5171 ${total} \u4E2A`) }] : []
    ];
    openMenu([
      { label: "\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00", icon: ICONS.open, action: () => void openInNewTab(bookmark.url) },
      { label: "\u7F16\u8F91\u2026", icon: ICONS.edit, action: () => openBookmarkDialog(source, { bookmark }) },
      ...reorder.length ? [{ separator: true }, ...reorder] : [],
      ...destinations.length ? [
        { separator: true },
        { heading: "\u79FB\u52A8\u5230\u6587\u4EF6\u5939" },
        ...destinations.map((folder) => ({ label: folderLabel(folder), icon: ICONS.move, action: () => void moveBookmark(bookmark.id, folder, void 0, `\u201C${name}\u201D\u5DF2\u79FB\u5230\u201C${folderLabel(folder)}\u201D`) }))
      ] : [],
      { separator: true },
      { label: "\u5220\u9664\u4E66\u7B7E", icon: ICONS.trash, danger: true, action: () => void deleteBookmark(bookmark) }
    ], at, `\u201C${name}\u201D\u7684\u64CD\u4F5C`);
  }
  function siteMenu(source, site, at) {
    openMenu([
      { label: "\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00", icon: ICONS.open, action: () => void openInNewTab(site.url) },
      { label: "\u6DFB\u52A0\u5230\u4E66\u7B7E", icon: ICONS.plus, action: () => openBookmarkDialog(source, { draft: { url: site.url, name: site.title } }) }
    ], at, `\u201C${site.title}\u201D\u7684\u64CD\u4F5C`);
  }
  async function moveBookmark(id, folder, targetId, announcement = "") {
    try {
      await appStore.moveBookmark(id, folder, targetId);
      if (announcement) document.ariaNotify(announcement);
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  }
  async function deleteBookmark(bookmark) {
    const confirmed = await confirmAction({
      title: `\u5220\u9664\u201C${bookmarkName(bookmark) || bookmark.url}\u201D\uFF1F`,
      confirmText: "\u5220\u9664",
      danger: true
    });
    if (confirmed) await appStore.deleteBookmark(bookmark.id).catch(notifyError);
  }
  async function createFolder() {
    const name = await promptText("\u65B0\u5EFA\u6587\u4EF6\u5939", { label: "\u540D\u79F0", placeholder: "\u4F8B\u5982\uFF1A\u5DE5\u4F5C\u3001\u5A31\u4E50" }, "\u521B\u5EFA");
    if (!name) return;
    try {
      if (await appStore.addFolder(name)) return;
      notifyError(new Error(`\u5DF2\u7ECF\u6709\u540D\u4E3A\u201C${name}\u201D\u7684\u6587\u4EF6\u5939`));
    } catch (error) {
      notifyError(error);
    }
  }
  async function renameFolder(folder) {
    const name = await promptText("\u91CD\u547D\u540D\u6587\u4EF6\u5939", { label: "\u540D\u79F0", value: folder });
    if (!name || name === folder) return;
    try {
      if (await appStore.renameFolder(folder, name)) return;
      notifyError(new Error(`\u5DF2\u7ECF\u6709\u540D\u4E3A\u201C${name}\u201D\u7684\u6587\u4EF6\u5939`));
    } catch (error) {
      notifyError(error);
    }
  }
  async function deleteFolder(folder) {
    const count = bookmarksIn(folder).length;
    const confirmed = await confirmAction({
      title: `\u5220\u9664\u6587\u4EF6\u5939\u201C${folderLabel(folder)}\u201D\uFF1F`,
      body: count ? `\u5176\u4E2D\u7684 ${count} \u4E2A\u4E66\u7B7E\u4F1A\u79FB\u5230\u201C${folderLabel(ROOT_FOLDER)}\u201D\uFF0C\u4E0D\u4F1A\u88AB\u5220\u9664\u3002` : "\u8FD9\u4E2A\u6587\u4EF6\u5939\u662F\u7A7A\u7684\u3002",
      confirmText: "\u5220\u9664",
      danger: true
    });
    if (confirmed) await appStore.deleteFolder(folder).catch(notifyError);
  }
  var init_bookmark_actions = __esm({
    "src/components/bookmark-actions.ts"() {
      "use strict";
      init_store();
      init_utils();
      init_icons();
      init_ui_layer();
    }
  });

  // src/components/bookmark-dialog.ts
  var BookmarkDialog;
  var init_bookmark_dialog = __esm({
    "src/components/bookmark-dialog.ts"() {
      "use strict";
      init_store();
      init_utils();
      init_bookmark_actions();
      init_ui_layer();
      BookmarkDialog = class extends HTMLElement {
        editing;
        connectedCallback() {
          document.addEventListener("open-bookmark-dialog", this.onOpen);
          appStore.addEventListener("change", this.onStoreChange);
        }
        disconnectedCallback() {
          document.removeEventListener("open-bookmark-dialog", this.onOpen);
          appStore.removeEventListener("change", this.onStoreChange);
          this.close();
        }
        onStoreChange = (event) => {
          const changes = event.detail?.changes;
          if (changes && !changes.includes("folders")) return;
          const select = this.querySelector('dialog[open] select[name="folder"]');
          if (!select) return;
          const current = select.value;
          const selected = appStore.state.folders.includes(current) ? current : ROOT_FOLDER;
          select.innerHTML = appStore.state.folders.map((item) => `<option value="${escapeHtml(item)}" ${item === selected ? "selected" : ""}>${escapeHtml(folderLabel(item))}</option>`).join("");
        };
        onOpen = (event) => {
          this.open(event.detail);
        };
        open({ bookmark, folder = ROOT_FOLDER, draft }) {
          this.close();
          this.editing = bookmark;
          const selected = bookmark?.folder ?? folder;
          const title = bookmark ? "\u7F16\u8F91\u4E66\u7B7E" : "\u6DFB\u52A0\u4E66\u7B7E";
          this.innerHTML = `
            <dialog class="modal bookmark-dialog glass-panel" aria-labelledby="bookmark-dialog-title" closedby="any">
                <form novalidate>
                    <h1 class="modal-title" id="bookmark-dialog-title">${title}</h1>
                    <label class="field">
                        <span>\u7F51\u5740</span>
                        <span class="field-with-icon">
                            <img referrerpolicy="no-referrer" class="url-preview" src="${DEFAULT_ICON}" alt="">
                            <input name="url" type="text" inputmode="url" required autocomplete="off" spellcheck="false" placeholder="example.com" ${bookmark ? "" : "autofocus"} value="${escapeHtml(bookmark?.url ?? draft?.url ?? "")}">
                        </span>
                    </label>
                    <label class="field">
                        <span>\u540D\u79F0</span>
                        <input name="name" type="text" maxlength="160" autocomplete="off" placeholder="\u7559\u7A7A\u5219\u4F7F\u7528\u7F51\u7AD9\u540D" ${bookmark ? "autofocus" : ""} value="${escapeHtml(bookmark?.name ?? draft?.name ?? "")}">
                    </label>
                    <label class="field">
                        <span>\u6587\u4EF6\u5939</span>
                        <span class="select-wrap"><select name="folder">${appStore.state.folders.map((item) => `<option value="${escapeHtml(item)}" ${item === selected ? "selected" : ""}>${escapeHtml(folderLabel(item))}</option>`).join("")}</select></span>
                    </label>
                    <details class="field-advanced" ${bookmark?.icon ? "open" : ""}>
                        <summary>\u81EA\u5B9A\u4E49\u56FE\u6807</summary>
                        <label class="field">
                            <span>\u56FE\u6807\u7F51\u5740\uFF08\u7559\u7A7A\u81EA\u52A8\u83B7\u53D6\uFF09</span>
                            <input name="icon" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://example.com/icon.png" value="${escapeHtml(bookmark?.icon ?? "")}">
                        </label>
                    </details>
                    <p class="field-error" id="bookmark-url-error" role="alert" hidden></p>
                    <footer class="modal-actions">
                        <button class="pill-button cancel-dialog" type="button">\u53D6\u6D88</button>
                        <button class="pill-button primary" type="submit">\u4FDD\u5B58</button>
                    </footer>
                </form>
            </dialog>
        `;
          const dialog = this.querySelector("dialog");
          const form = dialog.querySelector("form");
          const urlInput = form.querySelector('input[name="url"]');
          const iconInput = form.querySelector('input[name="icon"]');
          const preview = form.querySelector(".url-preview");
          const error = form.querySelector(".field-error");
          const updatePreview = () => {
            const custom = sanitizeRemoteUrl(iconInput.value.trim(), true);
            const url = normalizeUrl(urlInput.value);
            preview.src = custom && !isManagedFavicon(custom) ? custom : url ? faviconUrl(url, 64) : DEFAULT_ICON;
          };
          preview.addEventListener("error", () => {
            preview.src = DEFAULT_ICON;
          });
          updatePreview();
          const clearError = () => {
            error.hidden = true;
            urlInput.removeAttribute("aria-invalid");
            urlInput.removeAttribute("aria-describedby");
          };
          urlInput.addEventListener("input", () => {
            clearError();
            updatePreview();
          });
          iconInput.addEventListener("input", () => {
            clearError();
            updatePreview();
          });
          form.querySelector('input[name="name"]')?.addEventListener("input", clearError);
          form.querySelector('select[name="folder"]')?.addEventListener("change", clearError);
          form.querySelector(".cancel-dialog")?.addEventListener("click", () => this.close());
          dialog.addEventListener("close", () => {
            if (this.querySelector("dialog") !== dialog) return;
            this.editing = void 0;
            removeAfterExit(dialog);
          }, { once: true });
          form.addEventListener("submit", async (event) => {
            event.preventDefault();
            const submit = form.querySelector('button[type="submit"]');
            if (submit.disabled) return;
            const data = new FormData(form);
            const input = {
              url: String(data.get("url") ?? ""),
              name: String(data.get("name") ?? ""),
              folder: String(data.get("folder") ?? ROOT_FOLDER),
              icon: String(data.get("icon") ?? "").trim()
            };
            if (!normalizeUrl(input.url)) {
              error.textContent = "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u7F51\u5740\uFF0C\u4F8B\u5982 github.com";
              error.hidden = false;
              urlInput.setAttribute("aria-invalid", "true");
              urlInput.setAttribute("aria-describedby", error.id);
              urlInput.focus();
              return;
            }
            submit.disabled = true;
            form.setAttribute("aria-busy", "true");
            try {
              if (this.editing) await appStore.updateBookmark(this.editing.id, input);
              else await appStore.addBookmark(input);
              this.close();
            } catch (saveError) {
              error.textContent = saveError instanceof Error && saveError.message ? saveError.message : "\u4FDD\u5B58\u5931\u8D25";
              error.hidden = false;
            } finally {
              submit.disabled = false;
              form.removeAttribute("aria-busy");
            }
          });
          dialog.showModal();
        }
        close() {
          const dialog = this.querySelector("dialog");
          if (dialog?.open) dialog.close();
          else dialog?.remove();
          this.editing = void 0;
        }
      };
    }
  });

  // src/core/history.ts
  function siteKey(url) {
    return URL.parse(url)?.host.toLowerCase().replace(/^www\./, "") ?? "";
  }
  function rankSites(items) {
    const sites = /* @__PURE__ */ new Map();
    items.forEach((item) => {
      try {
        const url = new URL(String(item.url ?? ""));
        if (!["http:", "https:"].includes(url.protocol)) return;
        const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
        if (!hostname || hostname === "newtab" || /^google\.[a-z.]+$/.test(hostname) && url.pathname === "/search") return;
        const host = siteKey(url.href);
        const visits = Math.max(1, Number(item.visitCount) || 1);
        const stats = sites.get(host) ?? {
          host,
          hostname,
          port: url.port,
          url: "",
          title: "",
          count: 0,
          lastVisit: 0,
          origins: /* @__PURE__ */ new Map(),
          pages: /* @__PURE__ */ new Map(),
          folders: /* @__PURE__ */ new Map(),
          rootTitles: /* @__PURE__ */ new Map(),
          titles: /* @__PURE__ */ new Set()
        };
        stats.count += visits;
        stats.lastVisit = Math.max(stats.lastVisit, Number(item.lastVisitTime) || 0);
        add(stats.origins, url.origin, visits);
        if (!url.search) add(nested(stats.pages, url.origin), url.pathname, visits);
        else if (url.pathname.endsWith("/")) add(nested(stats.folders, url.origin), url.pathname, visits);
        const title = typeof item.title === "string" ? item.title.trim() : "";
        if (title) stats.titles.add(title);
        if (url.pathname === "/" && !url.search && title) {
          const current = stats.rootTitles.get(url.origin);
          if (!current || visits > current.visits) stats.rootTitles.set(url.origin, { title, visits });
        }
        sites.set(host, stats);
      } catch {
      }
    });
    return [...sites.values()].sort((left, right) => right.count - left.count || right.lastVisit - left.lastVisit).slice(0, 20).map(({ origins, pages, folders, rootTitles, titles, hostname, port, ...site }) => {
      const origin = top(origins);
      const rootTitle = rootTitles.get(origin)?.title ?? [...rootTitles.values()].sort((left, right) => right.visits - left.visits)[0]?.title ?? "";
      return {
        ...site,
        url: `${origin}${entryPath(pages.get(origin) ?? folders.get(origin) ?? /* @__PURE__ */ new Map())}`,
        title: siteName(hostname, port, rootTitle, titles)
      };
    });
  }
  function add(counts, key, visits) {
    counts.set(key, (counts.get(key) ?? 0) + visits);
  }
  function nested(maps, key) {
    let map = maps.get(key);
    if (!map) maps.set(key, map = /* @__PURE__ */ new Map());
    return map;
  }
  function top(counts) {
    return [...counts.entries()].sort((left, right) => right[1] - left[1])[0][0];
  }
  function entryPath(pages) {
    if (pages.has("/") || !pages.size) return "/";
    const sections = /* @__PURE__ */ new Map();
    pages.forEach((visits, path) => {
      const section2 = path.split("/")[1];
      if (section2) add(sections, section2, visits);
    });
    if (!sections.size) return "/";
    const section = top(sections);
    const byVisits = (left, right) => (pages.get(right) ?? 0) - (pages.get(left) ?? 0);
    const forms = [`/${section}/`, `/${section}`].filter((path) => pages.has(path));
    if (forms.length) return forms.sort(byVisits)[0];
    const entries = [...pages.keys()].filter((path) => path.startsWith(`/${section}/`) && (path.endsWith("/") || /\/index\.\w+$/i.test(path))).sort(byVisits);
    return entries[0] ?? "/";
  }
  function siteName(hostname, port, rootTitle, titles) {
    const known = knownSiteName(hostname);
    if (known) return known;
    const cleaned = rootTitle.replace(/^\(\d+\+?\)\s*/, "").split(TITLE_SEPARATOR)[0].trim();
    if (readable(cleaned)) return cleaned;
    const shared = sharedSuffix(titles);
    if (shared) return shared;
    const label = siteLabel(hostname);
    return port ? `${label}:${port}` : label;
  }
  function sharedSuffix(titles) {
    const suffixes = /* @__PURE__ */ new Map();
    titles.forEach((title) => {
      const parts = title.split(TITLE_SEPARATOR);
      if (parts.length > 1) add(suffixes, parts[parts.length - 1].trim(), 1);
    });
    if (!suffixes.size) return "";
    const [suffix, pages] = [...suffixes.entries()].sort((left, right) => right[1] - left[1])[0];
    return pages >= 2 && pages * 2 >= titles.size && readable(suffix) ? suffix : "";
  }
  function readable(name) {
    return Boolean(name) && name.length <= 18 && !isAddressLike(name);
  }
  function clearHistoryCache() {
    recentSites = null;
  }
  function invalidateHistory() {
    recentSites = null;
    historyChanges.dispatchEvent(new Event("clear"));
  }
  function loadRecentSites() {
    if (!watching && chrome.history?.onVisitRemoved) {
      chrome.history.onVisitRemoved.addListener(invalidateHistory);
      watching = true;
    }
    if (recentSites) return recentSites;
    const scan = searchHistory();
    recentSites = scan;
    scan.catch(() => {
      if (recentSites === scan) recentSites = null;
    });
    return scan;
  }
  async function searchHistory() {
    if (!chrome.history?.search) throw new Error("\u6D4F\u89C8\u5668\u672A\u5F00\u653E\u5386\u53F2\u8BB0\u5F55\u8BBF\u95EE");
    const items = await chrome.history.search({
      text: "",
      startTime: Date.now() - 30 * 24 * 60 * 60 * 1e3,
      maxResults: 3e3
    });
    return rankSites(items ?? []);
  }
  var TITLE_SEPARATOR, recentSites, historyChanges, watching;
  var init_history = __esm({
    "src/core/history.ts"() {
      "use strict";
      init_utils();
      TITLE_SEPARATOR = /\s+[-|–—·]\s+/;
      recentSites = null;
      historyChanges = new EventTarget();
      watching = false;
    }
  });

  // src/components/site-icon.ts
  function siteIcon({ url, name, bookmark }, className, size) {
    const host = hostOf(url);
    const letter = Array.from(cleanDisplayName(name) || host || "?")[0]?.toUpperCase() ?? "?";
    const [from, to, ink] = TILE_COLORS[hash(host) % TILE_COLORS.length];
    const image = bookmark ? `<img referrerpolicy="no-referrer" src="${escapeHtml(bookmarkIcon(bookmark))}" srcset="${escapeHtml(bookmarkIconSrcSet(bookmark))}" sizes="${size}px" data-icon-fallback="${escapeHtml(bookmarkIconFallback(bookmark))}" data-icon-can-upgrade="${bookmarkIconCanUpgrade(bookmark)}" alt="" decoding="async" draggable="false">` : `<img referrerpolicy="no-referrer" src="${escapeHtml(faviconUrl(url))}" srcset="${escapeHtml(faviconSrcSet(url))}" sizes="${size}px" alt="" loading="lazy" decoding="async" draggable="false">`;
    return `<span class="app-icon ${className}" style="--tile-from:${from};--tile-to:${to};--tile-ink:${ink}">${image}<span class="app-letter" aria-hidden="true">${escapeHtml(letter)}</span></span>`;
  }
  function bindSiteIcons(root) {
    root.querySelectorAll(".app-icon > img").forEach((image) => {
      if (image.dataset.bound) return;
      image.dataset.bound = "true";
      const tile = image.parentElement;
      const fallback = image.dataset.iconFallback;
      const useFallback = () => {
        if (!fallback || image.dataset.fallbackUsed === "true" || fallback.startsWith("data:")) {
          tile.classList.add("is-letter");
          return;
        }
        image.dataset.fallbackUsed = "true";
        image.removeAttribute("srcset");
        image.src = fallback;
      };
      image.addEventListener("load", () => {
        if (image.dataset.iconCanUpgrade === "true" && image.dataset.fallbackUsed !== "true" && image.naturalWidth > 0 && image.naturalWidth < 64) {
          useFallback();
        }
      });
      image.addEventListener("error", useFallback);
      if (image.complete && image.naturalWidth === 0 && image.getAttribute("src")) useFallback();
    });
  }
  function hostOf(url) {
    return URL.parse(url)?.hostname.replace(/^www\./, "") ?? "";
  }
  function hash(value) {
    let result = 0;
    for (const character of value) result = result * 31 + character.charCodeAt(0) >>> 0;
    return result;
  }
  var TILE_COLORS;
  var init_site_icon = __esm({
    "src/components/site-icon.ts"() {
      "use strict";
      init_utils();
      TILE_COLORS = [
        ["#3a414a", "#0d1117", "#ffffff"],
        ["#ff5f57", "#d42a22", "#ffffff"],
        ["#ffd76a", "#f4a320", "#5a3800"],
        ["#ff8db8", "#e0447c", "#ffffff"],
        ["#b9a2ff", "#7446f5", "#ffffff"],
        ["#4fb0ff", "#0a68ec", "#ffffff"],
        ["#53d891", "#169a55", "#ffffff"],
        ["#ffa35c", "#f06a12", "#ffffff"],
        ["#8b8ff8", "#5056d8", "#ffffff"]
      ];
    }
  });

  // src/components/bookmark-index.ts
  var MIN_ROWS, ROW_HEIGHT, MAX_HEIGHT_SHARE, RECENT_LIMIT, BOOKMARK_TYPE, ICON_SIZE, BookmarkIndex;
  var init_bookmark_index = __esm({
    "src/components/bookmark-index.ts"() {
      "use strict";
      init_history();
      init_store();
      init_utils();
      init_base();
      init_bookmark_actions();
      init_icons();
      init_site_icon();
      init_ui_layer();
      MIN_ROWS = 4;
      ROW_HEIGHT = 28;
      MAX_HEIGHT_SHARE = 0.4;
      RECENT_LIMIT = 8;
      BOOKMARK_TYPE = "application/x-newtab-bookmark";
      ICON_SIZE = 16;
      BookmarkIndex = class extends StoreElement {
        observedChanges = ["bookmarks", "folders", "settings.layout"];
        draggingId = null;
        listeners = null;
        /** The control that last had focus in the index, by its `data-focus-key`, and its folder. */
        lastFocus = null;
        /** Refits when the footer gives the index a different width, e.g. once the pause button appears. */
        resizeObserver = new ResizeObserver(() => this.refit());
        /** The width and window height the rows were last fitted to. */
        fittedSize = "";
        recent = { sites: [], state: "idle", error: "" };
        connectedCallback() {
          this.listeners = new AbortController();
          const { signal } = this.listeners;
          this.addEventListener("click", this.onClick, { signal });
          this.addEventListener("contextmenu", this.onContextMenu, { signal });
          this.addEventListener("dragstart", this.onDragStart, { signal });
          this.addEventListener("dragover", this.onDragOver, { signal });
          this.addEventListener("dragleave", this.onDragLeave, { signal });
          this.addEventListener("drop", this.onDrop, { signal });
          this.addEventListener("dragend", this.onDragEnd, { signal });
          this.addEventListener("wheel", this.onWheel, { passive: false, signal });
          this.addEventListener("focusin", this.onFocusIn, { signal });
          this.addEventListener("focusout", this.onFocusOut, { signal });
          window.addEventListener("resize", this.refit, { signal });
          historyChanges.addEventListener("clear", this.clearRecent, { signal });
          for (const element of document.querySelectorAll(".hero, backup-toast")) this.resizeObserver.observe(element);
          document.addEventListener("close", this.onOverlayClosed, { capture: true, signal });
          document.addEventListener("toggle", (event) => {
            if (event.newState === "closed") this.onOverlayClosed();
          }, { capture: true, signal });
          this.resizeObserver.observe(this);
          super.connectedCallback();
        }
        disconnectedCallback() {
          super.disconnectedCallback();
          this.listeners?.abort();
          this.listeners = null;
          this.resizeObserver.disconnect();
        }
        scan = 0;
        viewKey = "";
        clearRecent = () => {
          ++this.scan;
          this.recent = { sites: [], state: "idle", error: "" };
          if (!this.hidden && appStore.state.settings.layout.showRecent) void this.loadRecent();
          this.refreshRecent();
        };
        refreshRecent() {
          const group2 = this.querySelector(".is-recent");
          if (!group2) return;
          group2.outerHTML = this.recentTemplate();
          bindSiteIcons(this.querySelector(".is-recent"));
          this.fit();
        }
        key() {
          const { showBookmarks, showRecent, openInNewTab: openInNewTab2 } = appStore.state.settings.layout;
          return JSON.stringify([showBookmarks, showRecent, openInNewTab2]);
        }
        handleStoreChange(changes) {
          if (!changes || changes.includes("bookmarks") || changes.includes("folders") || this.key() !== this.viewKey) this.render();
        }
        render() {
          this.viewKey = this.key();
          const { showBookmarks, showRecent } = appStore.state.settings.layout;
          this.hidden = !showBookmarks;
          if (!showRecent) {
            ++this.scan;
            this.recent = { sites: [], state: "idle", error: "" };
            this.querySelector(".is-recent")?.remove();
          }
          if (this.hidden) return;
          const scroll = this.querySelector(".index")?.scrollLeft ?? 0;
          const groups = Map.groupBy(appStore.state.bookmarks, (bookmark) => bookmark.folder);
          const renderGroup = (folder) => this.groupTemplate(folder, (groups.get(folder) ?? []).sort(compareBookmarks));
          if (showRecent && this.recent.state === "idle") void this.loadRecent();
          const folders = appStore.state.folders.filter((folder) => folder !== ROOT_FOLDER);
          const focus = this.contains(document.activeElement) ? this.lastFocus : null;
          this.innerHTML = `
            <nav class="index" aria-label="\u4E66\u7B7E">
                ${renderGroup(ROOT_FOLDER)}
                ${folders.map(renderGroup).join("")}
                ${showRecent ? this.recentTemplate() : ""}
            </nav>`;
          bindSiteIcons(this);
          this.fit();
          this.querySelector(".index").scrollLeft = scroll;
          if (focus) {
            this.lastFocus = focus;
            this.restoreFocus();
          }
        }
        /** Remembers the focused control by what it stands for, since a redraw replaces the element itself. */
        onFocusIn = (event) => {
          const target = event.target.closest("[data-focus-key]");
          if (target) this.lastFocus = { key: target.dataset.focusKey, folder: target.closest(".index-group")?.dataset.folder ?? ROOT_FOLDER };
        };
        /** Focus that leaves for a menu or dialog it opened will come back here; leaving for anywhere else ends that. */
        onFocusOut = (event) => {
          const next = event.relatedTarget;
          if (!next || !(this.contains(next) || next.closest("dialog, .context-menu"))) this.lastFocus = null;
        };
        /**
         * A menu or dialog opened from the index returns focus to its opener when it
         * closes, but a save may have redrawn the index meanwhile; focus then goes to
         * the same control in the new index, or to its folder if that control is gone.
         */
        onOverlayClosed = () => {
          requestAnimationFrame(() => {
            if (this.lastFocus && (document.activeElement === document.body || !document.activeElement)) this.restoreFocus();
          });
        };
        restoreFocus() {
          if (!this.lastFocus) return;
          const { key, folder } = this.lastFocus;
          const group2 = this.querySelector(`.index-group[data-folder="${CSS.escape(folder)}"]`);
          const target = this.querySelector(`[data-focus-key="${CSS.escape(key)}"]`) ?? group2?.querySelector("[data-bookmark-id], .index-more, [data-add-folder]") ?? this.querySelector("[data-focus-key]");
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        groupTemplate(folder, bookmarks) {
          const label = escapeHtml(folderLabel(folder));
          const key = escapeHtml(folder);
          const empty = bookmarks.length ? "" : folder === ROOT_FOLDER && !appStore.state.bookmarks.length ? `<li><button class="index-link index-first" type="button" data-add-folder="${key}" data-focus-key="first">${ICONS.plus}\u6DFB\u52A0\u7B2C\u4E00\u4E2A\u4E66\u7B7E</button></li>` : '<li class="index-note">\u62D6\u4E66\u7B7E\u5230\u8FD9\u91CC</li>';
          return `
            <section class="index-group" data-folder="${key}">
                <div class="index-heading">
                    <h2 class="index-title">${label}</h2>
                    <button class="index-action" type="button" data-add-folder="${key}" data-focus-key="add:${key}" aria-label="\u6DFB\u52A0\u4E66\u7B7E\u5230\u201C${label}\u201D" title="\u6DFB\u52A0\u4E66\u7B7E">${ICONS.plus}</button>
                    <button class="index-action index-more" type="button" data-focus-key="more:${key}" aria-haspopup="menu" aria-expanded="false" aria-label="\u201C${label}\u201D\u7684\u66F4\u591A\u64CD\u4F5C" title="\u66F4\u591A\u64CD\u4F5C">${ICONS.more}</button>
                </div>
                <ul class="index-list">
                    ${bookmarks.map((bookmark) => this.bookmarkTemplate(bookmark)).join("")}
                    ${empty}
                </ul>
            </section>`;
        }
        bookmarkTemplate(bookmark) {
          const name = bookmarkName(bookmark);
          return `
            <li><a class="index-link" href="${escapeHtml(bookmark.url)}" ${this.target()} rel="noopener noreferrer"
                data-bookmark-id="${escapeHtml(bookmark.id)}" data-focus-key="bookmark:${escapeHtml(bookmark.id)}" draggable="true" title="${escapeHtml(name)}&#10;${escapeHtml(bookmark.url)}">
                ${siteIcon({ url: bookmark.url, name: bookmark.name, bookmark }, "index-icon", ICON_SIZE)}<span class="index-name">${escapeHtml(name)}</span>
            </a></li>`;
        }
        recentTemplate() {
          const { sites, state } = this.recent;
          const items = state === "ready" ? sites.slice(0, RECENT_LIMIT).map((site, index) => `
                <li><a class="index-link" href="${escapeHtml(site.url)}" ${this.target()} rel="noopener noreferrer" data-recent-index="${index}" data-focus-key="recent:${index}" title="${escapeHtml(site.host)}">
                    ${siteIcon({ url: site.url, name: site.title }, "index-icon", ICON_SIZE)}<span class="index-name">${escapeHtml(site.title)}</span>
                </a></li>`).join("") : "";
          const note = state === "error" ? escapeHtml(this.recent.error) : state === "ready" && !items ? "\u6CA1\u6709\u8FD1\u671F\u8BB0\u5F55" : state === "ready" ? "" : "\u6B63\u5728\u6574\u7406\u2026";
          return `
            <section class="index-group is-recent">
                <div class="index-heading"><h2 class="index-title">\u5E38\u8BBF\u95EE</h2></div>
                <ul class="index-list">${items}${note ? `<li class="index-note">${note}</li>` : ""}</ul>
            </section>`;
        }
        target() {
          return appStore.state.settings.layout.openInNewTab ? 'target="_blank"' : "";
        }
        availableHeight() {
          const home = this.closest(".home");
          const style = getComputedStyle(home);
          const hero = home.querySelector(".hero");
          const toast = home.querySelector("backup-toast");
          const reserve = toast && !toast.hidden && getComputedStyle(toast).position !== "fixed" ? toast.offsetHeight + parseFloat(style.rowGap) : 0;
          return innerHeight - hero.offsetTop - hero.offsetHeight - parseFloat(style.paddingBottom) - parseFloat(style.rowGap) - reserve - ROW_HEIGHT;
        }
        sizeKey(available) {
          return `${this.getBoundingClientRect().width}x${window.innerHeight}:${available}`;
        }
        /** A window resize and the resize observer both land here; only a real size change refits. */
        refit = () => {
          const available = this.availableHeight();
          const key = this.sizeKey(available);
          if (key !== this.fittedSize) this.fit(available, key);
        };
        /**
         * The fewest rows (from MIN_ROWS, up to a share of the window) at which every
         * column fits the width; past that the index scrolls sideways. More rows only
         * ever narrow the index, so a binary search needs a few layouts, not one per row.
         */
        fit(available = this.availableHeight(), key = this.sizeKey(available)) {
          const index = this.querySelector(".index");
          if (!index) return;
          this.fittedSize = key;
          const longest = Math.max(MIN_ROWS, ...[...index.querySelectorAll(".index-list")].map((list) => list.childElementCount));
          const maxRows = Math.min(longest, Math.max(1, Math.floor(Math.min(available, innerHeight * MAX_HEIGHT_SHARE) / ROW_HEIGHT)));
          const fits = (rows) => {
            index.style.setProperty("--rows", String(rows));
            return index.scrollWidth <= index.clientWidth + 1;
          };
          let low = Math.min(MIN_ROWS, maxRows);
          let high = maxRows;
          while (low < high) {
            const middle = Math.floor((low + high) / 2);
            if (fits(middle)) high = middle;
            else low = middle + 1;
          }
          index.style.setProperty("--rows", String(low));
        }
        /** A mouse wheel scrolls an overflowing index sideways. */
        onWheel = (event) => {
          const index = this.querySelector(".index");
          if (!index || index.scrollWidth <= index.clientWidth || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
          event.preventDefault();
          index.scrollLeft += event.deltaY;
        };
        onClick = (event) => {
          const target = event.target;
          const add2 = target.closest("[data-add-folder]");
          if (add2) {
            openBookmarkDialog(this, { folder: add2.dataset.addFolder ?? ROOT_FOLDER });
            return;
          }
          const more = target.closest(".index-more");
          if (more) {
            this.openFolderMenu(more.closest(".index-group")?.dataset.folder ?? ROOT_FOLDER, more);
            return;
          }
          const link = target.closest("a.index-link");
          if (link) interceptExtensionLink(event, link.href);
        };
        onContextMenu = (event) => {
          const target = event.target;
          if (!target.closest(".index")) return;
          event.preventDefault();
          const link = target.closest(".index-link");
          const group2 = target.closest(".index-group");
          const at = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : link ?? group2 ?? target;
          if (link?.dataset.recentIndex !== void 0) {
            const site = this.recent.sites[Number(link.dataset.recentIndex)];
            if (site) siteMenu(this, site, at);
            return;
          }
          const bookmark = link?.dataset.bookmarkId ? findBookmark(link.dataset.bookmarkId) : void 0;
          if (bookmark) bookmarkMenu(this, bookmark, at);
          else if (group2 && !group2.classList.contains("is-recent")) this.openFolderMenu(group2.dataset.folder ?? ROOT_FOLDER, at);
        };
        openFolderMenu(folder, at) {
          const add2 = { label: "\u6DFB\u52A0\u4E66\u7B7E\u2026", icon: ICONS.plus, action: () => openBookmarkDialog(this, { folder }) };
          const create = { label: "\u65B0\u5EFA\u6587\u4EF6\u5939\u2026", icon: ICONS.folderPlus, action: () => void createFolder() };
          const label = `\u201C${folderLabel(folder)}\u201D\u7684\u64CD\u4F5C`;
          if (folder === ROOT_FOLDER) {
            openMenu([add2, create], at, label);
            return;
          }
          openMenu([
            add2,
            { label: "\u91CD\u547D\u540D\u2026", icon: ICONS.edit, action: () => void renameFolder(folder) },
            create,
            { separator: true },
            { label: "\u5220\u9664\u6587\u4EF6\u5939", icon: ICONS.trash, danger: true, action: () => void deleteFolder(folder) }
          ], at, label);
        }
        onDragStart = (event) => {
          const link = event.target.closest("[data-bookmark-id]");
          if (!link) return;
          this.draggingId = link.dataset.bookmarkId ?? null;
          event.dataTransfer?.setData(BOOKMARK_TYPE, this.draggingId ?? "");
          if (event.dataTransfer) event.dataTransfer.effectAllowed = "copyMove";
          link.classList.add("is-dragging");
        };
        /**
         * A bookmark under the pointer takes the drop (reorder): its upper half puts
         * the dragged one above it, its lower half below. Elsewhere the whole folder
         * group takes it (move to the end).
         */
        onDragOver = (event) => {
          if (this.draggingId === null) return;
          const target = this.dropTarget(event);
          if (!target) {
            this.clearDropTargets();
            return;
          }
          event.preventDefault();
          if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
          const side = target.dataset.bookmarkId ? this.dropsAfter(target, event) ? "drop-after" : "drop-before" : "";
          if (target.classList.contains("drop-target") && (!side || target.classList.contains(side))) return;
          this.clearDropTargets();
          target.classList.add("drop-target");
          if (side) target.classList.add(side);
        };
        onDragLeave = (event) => {
          if (!this.contains(event.relatedTarget)) this.clearDropTargets();
        };
        onDrop = (event) => {
          const target = this.dropTarget(event);
          const id = this.draggingId;
          this.clearDropTargets();
          if (!target || id === null) return;
          event.preventDefault();
          const group2 = target.closest(".index-group");
          let folder = group2?.dataset.folder ?? ROOT_FOLDER;
          let before;
          if (target.dataset.bookmarkId) {
            folder = findBookmark(target.dataset.bookmarkId)?.folder ?? folder;
            const links = this.bookmarkLinks(group2);
            before = this.dropsAfter(target, event) ? links.slice(links.indexOf(target) + 1).find((link) => String(link.dataset.bookmarkId) !== String(id))?.dataset.bookmarkId : target.dataset.bookmarkId;
          }
          this.placeDragged(String(id), group2, before);
          void moveBookmark(id, folder, before).then((saved) => {
            if (!saved) this.render();
          });
        };
        /** Lower half of a bookmark: the drop goes below it. */
        dropsAfter(link, event) {
          const box = link.getBoundingClientRect();
          return event.clientY > box.top + box.height / 2;
        }
        bookmarkLinks(group2) {
          return [...group2?.querySelectorAll("[data-bookmark-id]") ?? []];
        }
        /**
         * Puts the dropped row where it landed straight away, rather than leaving it
         * at its old place until the save comes back and the index is redrawn.
         */
        placeDragged(id, group2, before) {
          const row = this.querySelector(`[data-bookmark-id="${CSS.escape(id)}"]`)?.closest("li");
          const list = group2?.querySelector(".index-list");
          if (!row || !list) return;
          const anchor = before ? list.querySelector(`[data-bookmark-id="${CSS.escape(before)}"]`)?.closest("li") : null;
          if (anchor) list.insertBefore(row, anchor);
          else list.insertBefore(row, list.querySelector(".index-note, li:has(.index-first)"));
          row.querySelector(".is-dragging")?.classList.remove("is-dragging");
        }
        onDragEnd = () => {
          this.draggingId = null;
          this.querySelectorAll(".is-dragging").forEach((item) => item.classList.remove("is-dragging"));
          this.clearDropTargets();
        };
        dropTarget(event) {
          const target = event.target;
          const link = target.closest("[data-bookmark-id]");
          if (link) return String(link.dataset.bookmarkId) === String(this.draggingId) ? null : link;
          return target.closest(".index-group[data-folder]");
        }
        clearDropTargets() {
          this.querySelectorAll(".drop-target").forEach((item) => item.classList.remove("drop-target", "drop-before", "drop-after"));
        }
        async loadRecent() {
          const token = ++this.scan;
          this.recent = { ...this.recent, state: "loading", error: "" };
          try {
            const sites = await loadRecentSites();
            if (token !== this.scan) return;
            this.recent = { sites, state: "ready", error: "" };
          } catch (error) {
            if (token !== this.scan) return;
            this.recent = { sites: [], state: "error", error: error instanceof Error && error.message ? error.message : "\u8BFB\u53D6\u6D4F\u89C8\u8BB0\u5F55\u5931\u8D25" };
          }
          if (this.isConnected) this.refreshRecent();
        }
      };
    }
  });

  // src/components/dashboard-header.ts
  function formatDate(date, format) {
    const weekday = date.toLocaleDateString("zh-CN", { weekday: format === "long" ? "long" : "short" });
    const month = date.getMonth() + 1;
    return format === "long" ? `${month}\u6708${date.getDate()}\u65E5 ${weekday}` : `${month}/${date.getDate()} ${weekday}`;
  }
  var DashboardHeader;
  var init_dashboard_header = __esm({
    "src/components/dashboard-header.ts"() {
      "use strict";
      init_store();
      init_base();
      DashboardHeader = class extends StoreElement {
        observedChanges = ["settings.layout", "settings.appearance"];
        clockTimer = 0;
        connectedCallback() {
          super.connectedCallback();
          this.scheduleTick();
          document.addEventListener("visibilitychange", this.onVisibility);
        }
        disconnectedCallback() {
          super.disconnectedCallback();
          window.clearTimeout(this.clockTimer);
          document.removeEventListener("visibilitychange", this.onVisibility);
        }
        /** Background tabs and sleep delay timers, so a tab coming back corrects the time at once. */
        onVisibility = () => {
          if (document.visibilityState !== "visible") {
            window.clearTimeout(this.clockTimer);
            this.clockTimer = 0;
            return;
          }
          if (this.hidden) return;
          this.updateClock();
          this.scheduleTick();
        };
        render() {
          this.hidden = !appStore.state.settings.layout.showClock;
          if (this.hidden) {
            window.clearTimeout(this.clockTimer);
            this.clockTimer = 0;
            return;
          }
          if (!this.querySelector(".hero-time")) {
            this.innerHTML = '<p class="hero-date" id="date"></p><time class="hero-time" id="time">--:--</time>';
          }
          this.updateClock();
          this.scheduleTick();
        }
        /** Wakes up on the minute boundary instead of polling every second. */
        scheduleTick() {
          window.clearTimeout(this.clockTimer);
          this.clockTimer = 0;
          if (this.hidden || document.visibilityState !== "visible") return;
          const now = /* @__PURE__ */ new Date();
          const delay = 6e4 - (now.getSeconds() * 1e3 + now.getMilliseconds()) + 20;
          this.clockTimer = window.setTimeout(() => {
            this.updateClock();
            this.scheduleTick();
          }, delay);
        }
        updateClock() {
          const time = this.querySelector("#time");
          const date = this.querySelector("#date");
          if (!time || !date) return;
          const now = /* @__PURE__ */ new Date();
          const { clockFormat, dateFormat } = appStore.state.settings.appearance;
          time.dateTime = now.toISOString();
          time.textContent = now.toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: clockFormat === "12h"
          });
          date.textContent = formatDate(now, dateFormat);
        }
      };
    }
  });

  // src/components/hdr-glass.ts
  function isHdrDisplay() {
    return hdrMedia.matches;
  }
  function onHdrDisplayChange(listener) {
    hdrMedia.addEventListener("change", listener);
    return () => hdrMedia.removeEventListener("change", listener);
  }
  var MAX_RIMS, PEAK, MAX_PIXELS, FRAME_FLOATS, RIM_FLOATS, HDR_SHADER, hdrMedia, HdrRimLayer;
  var init_hdr_glass = __esm({
    "src/components/hdr-glass.ts"() {
      "use strict";
      MAX_RIMS = 16;
      PEAK = 2.2;
      MAX_PIXELS = 3840 * 2400;
      FRAME_FLOATS = 8;
      RIM_FLOATS = 8;
      HDR_SHADER = `
struct Frame {
    pointer: vec2f,
    count: f32,
    scale: f32,
    peak: f32,
    unused0: f32,
    unused1: f32,
    unused2: f32,
}

struct Rim {
    rect: vec4f,
    shape: vec4f,
}

@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var<uniform> rims: array<Rim, ${MAX_RIMS}>;

@vertex
fn vertexMain(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
    var positions = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
    return vec4f(positions[index], 0.0, 1.0);
}

fn roundedRect(point: vec2f, half: vec2f, radius: f32) -> f32 {
    let corner = abs(point) - half + vec2f(radius);
    return length(max(corner, vec2f(0.0))) + min(max(corner.x, corner.y), 0.0) - radius;
}

@fragment
fn fragmentMain(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let point = position.xy / frame.scale;
    let pixel = 1.0 / frame.scale;
    let light = normalize(vec2f(-0.55, -0.85));
    var radiance = 0.0;
    var coverage = 0.0;
    for (var index = 0u; index < u32(frame.count); index = index + 1u) {
        let rim = rims[index];
        let half = rim.rect.zw * 0.5;
        let local = point - rim.rect.xy - half;
        let radius = min(rim.shape.x, min(half.x, half.y));
        let distance = roundedRect(local, half, radius);
        if (distance > pixel || distance < -4.0) {
            continue;
        }
        // A 1.25 px band just inside the edge, anti-aliased to the device pixel on both sides.
        let band = smoothstep(-1.25 - pixel, -1.25, distance) * (1.0 - smoothstep(-pixel, pixel * 0.5, distance));
        let step = 0.5;
        let normal = normalize(vec2f(
            roundedRect(local + vec2f(step, 0.0), half, radius) - roundedRect(local - vec2f(step, 0.0), half, radius),
            roundedRect(local + vec2f(0.0, step), half, radius) - roundedRect(local - vec2f(0.0, step), half, radius)
        ));
        let facing = max(dot(normal, light), 0.0);
        let away = max(-dot(normal, light), 0.0);
        let toPointer = point - frame.pointer;
        let glint = rim.shape.z * exp(-dot(toPointer, toPointer) / 1800.0);
        let brightness = 0.12 + pow(facing, 2.0) * 0.6 + pow(away, 3.0) * 0.18 + glint * 1.3;
        radiance = radiance + band * brightness * rim.shape.y;
        coverage = max(coverage, band * rim.shape.y);
    }
    // Premultiplied light that may exceed its alpha: it adds to what is below, past SDR white on HDR screens.
    return vec4f(vec3f(radiance * frame.peak), coverage * 0.3);
}`;
      hdrMedia = window.matchMedia("(dynamic-range: high)");
      HdrRimLayer = class {
        /** `onActivate` runs whenever the layer starts drawing, so its owner can measure the rims for it. */
        constructor(onActivate = () => void 0) {
          this.onActivate = onActivate;
          this.canvas.className = "hdr-glass-layer";
          this.canvas.setAttribute("aria-hidden", "true");
        }
        onActivate;
        canvas = document.createElement("canvas");
        device = null;
        context = null;
        pipeline = null;
        frameBuffer = null;
        rimBuffer = null;
        bindGroup = null;
        rims = [];
        pointer = { x: -1e4, y: -1e4 };
        initializing = false;
        enabled = false;
        drawFrame = 0;
        retryTimer = 0;
        lostCount = 0;
        stopWatchingDisplay = null;
        stopWatchingDpr = null;
        classObserver = new MutationObserver(() => this.onDisplayChange());
        /** Uniform data for one frame, reused while the pointer moves instead of allocated per frame. */
        frameData = new Float32Array(FRAME_FLOATS);
        rimData = new Float32Array(MAX_RIMS * RIM_FLOATS);
        /** Ready to draw: HDR screen, the setting on, transparency kept and a WebGPU device. */
        get active() {
          return Boolean(this.device) && this.wantsHdr();
        }
        wantsHdr() {
          return isHdrDisplay() && document.body.classList.contains("hdr-highlights") && !document.body.classList.contains("reduce-transparency");
        }
        setRendererState(state) {
          if (this.canvas.dataset.hdrRenderer === state) return;
          this.canvas.dataset.hdrRenderer = state;
          document.dispatchEvent(new Event("hdr-state"));
        }
        connect() {
          this.classObserver.observe(document.body, { attributeFilter: ["class"] });
          this.stopWatchingDisplay = onHdrDisplayChange(this.onDisplayChange);
          this.watchDpr();
          window.addEventListener("resize", this.onResize);
          this.onDisplayChange();
        }
        disconnect() {
          this.classObserver.disconnect();
          this.stopWatchingDisplay?.();
          this.stopWatchingDisplay = null;
          this.stopWatchingDpr?.();
          this.stopWatchingDpr = null;
          window.removeEventListener("resize", this.onResize);
          this.enabled = false;
          this.release();
        }
        watchDpr() {
          this.stopWatchingDpr?.();
          const media = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
          const onChange = () => {
            this.watchDpr();
            this.onResize();
          };
          media.addEventListener("change", onChange, { once: true });
          this.stopWatchingDpr = () => media.removeEventListener("change", onChange);
        }
        release() {
          cancelAnimationFrame(this.drawFrame);
          this.drawFrame = 0;
          window.clearTimeout(this.retryTimer);
          this.retryTimer = 0;
          this.lostCount = 0;
          this.context?.unconfigure?.();
          this.device?.destroy?.();
          this.context = this.frameBuffer = this.rimBuffer = this.pipeline = this.bindGroup = null;
          this.rims = [];
          this.canvas.dataset.hdrCount = "0";
          this.setRendererState("disabled");
          this.device = null;
          this.canvas.classList.remove("is-visible");
        }
        update(rims, pointer) {
          if (!rims.length && !this.rims.length && this.canvas.dataset.hdrCount === "0") return;
          this.rims = rims.slice(0, MAX_RIMS);
          this.pointer = pointer;
          this.canvas.dataset.hdrCount = String(this.rims.length);
          if (this.drawFrame) cancelAnimationFrame(this.drawFrame);
          this.drawFrame = 0;
          this.draw();
        }
        onDisplayChange = () => {
          const enabled = this.wantsHdr();
          if (this.enabled === enabled) return;
          this.enabled = enabled;
          if (!enabled) return this.release();
          this.onResize();
          void this.initialize();
        };
        onResize = () => {
          if (!this.enabled) return;
          const ratio = Math.max(1, window.devicePixelRatio || 1);
          const scale = Math.min(ratio, Math.sqrt(MAX_PIXELS / Math.max(1, innerWidth * innerHeight)));
          this.canvas.width = Math.max(1, Math.round(innerWidth * scale));
          this.canvas.height = Math.max(1, Math.round(innerHeight * scale));
          this.scheduleDraw();
        };
        async initialize() {
          if (this.device || this.initializing || !this.enabled) return;
          if (!("gpu" in navigator)) {
            this.setRendererState("unavailable");
            return;
          }
          this.initializing = true;
          let pending;
          try {
            const gpu = navigator.gpu;
            const adapter = await gpu?.requestAdapter();
            if (!this.enabled) return;
            if (!adapter) {
              this.setRendererState("unavailable");
              return;
            }
            const device = pending = await adapter.requestDevice();
            if (!this.enabled) return;
            const context = this.canvas.getContext("webgpu");
            if (!context) {
              this.setRendererState("unavailable");
              return;
            }
            context.configure({
              device,
              format: "rgba16float",
              alphaMode: "premultiplied",
              toneMapping: { mode: "extended" }
            });
            const shader = device.createShaderModule({ code: HDR_SHADER });
            const pipeline = device.createRenderPipeline({
              layout: "auto",
              vertex: { module: shader, entryPoint: "vertexMain" },
              fragment: {
                module: shader,
                entryPoint: "fragmentMain",
                targets: [{ format: "rgba16float" }]
              },
              primitive: { topology: "triangle-list" }
            });
            const frameBuffer = device.createBuffer({ size: FRAME_FLOATS * 4, usage: 64 | 8 });
            const rimBuffer = device.createBuffer({ size: MAX_RIMS * RIM_FLOATS * 4, usage: 64 | 8 });
            this.bindGroup = device.createBindGroup({
              layout: pipeline.getBindGroupLayout(0),
              entries: [
                { binding: 0, resource: { buffer: frameBuffer } },
                { binding: 1, resource: { buffer: rimBuffer } }
              ]
            });
            this.device = device;
            pending = null;
            this.context = context;
            this.pipeline = pipeline;
            this.frameBuffer = frameBuffer;
            this.rimBuffer = rimBuffer;
            this.lostCount = 0;
            this.setRendererState("webgpu");
            void device.lost.then((info) => {
              if (this.device !== device) return;
              this.device = null;
              this.context = this.frameBuffer = this.rimBuffer = this.pipeline = this.bindGroup = null;
              this.setRendererState("lost");
              this.syncVisibility();
              if (info?.reason !== "destroyed" && this.enabled && this.lostCount < 3) {
                const delay = 500 * 2 ** this.lostCount++;
                window.clearTimeout(this.retryTimer);
                this.retryTimer = window.setTimeout(() => void this.initialize(), delay);
              }
            });
            this.syncVisibility();
          } catch {
            this.setRendererState("unavailable");
          } finally {
            pending?.destroy?.();
            this.initializing = false;
          }
        }
        syncVisibility() {
          const active = this.active;
          const activated = active && !this.canvas.classList.contains("is-visible");
          this.canvas.classList.toggle("is-visible", active);
          if (!active) return;
          this.scheduleDraw();
          if (activated) this.onActivate();
        }
        scheduleDraw() {
          if (this.drawFrame || !this.active) return;
          this.drawFrame = requestAnimationFrame(() => {
            this.drawFrame = 0;
            this.draw();
          });
        }
        draw() {
          if (!this.active) return;
          const scale = this.canvas.width / Math.max(1, innerWidth);
          this.frameData.set([this.pointer.x, this.pointer.y, this.rims.length, scale, PEAK]);
          this.device.queue.writeBuffer(this.frameBuffer, 0, this.frameData);
          const rims = this.rimData;
          this.rims.forEach((rim, index) => {
            const offset = index * RIM_FLOATS;
            rims[offset] = rim.x;
            rims[offset + 1] = rim.y;
            rims[offset + 2] = rim.width;
            rims[offset + 3] = rim.height;
            rims[offset + 4] = rim.radius;
            rims[offset + 5] = rim.opacity;
            rims[offset + 6] = rim.glint;
          });
          this.device.queue.writeBuffer(this.rimBuffer, 0, rims, 0, this.rims.length * RIM_FLOATS);
          const encoder = this.device.createCommandEncoder();
          const pass = encoder.beginRenderPass({
            colorAttachments: [{
              view: this.context.getCurrentTexture().createView(),
              clearValue: { r: 0, g: 0, b: 0, a: 0 },
              loadOp: "clear",
              storeOp: "store"
            }]
          });
          pass.setPipeline(this.pipeline);
          pass.setBindGroup(0, this.bindGroup);
          if (this.rims.length) pass.draw(3);
          pass.end();
          this.device.queue.submit([encoder.finish()]);
        }
      };
    }
  });

  // src/components/liquid-optics.ts
  function opticalShapeKey(shape) {
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    return `${shape.width}x${shape.height}r${shape.radius}@${ratio}`;
  }
  function convexSquircle(value) {
    return Math.pow(1 - Math.pow(1 - value, 4), 1 / 4);
  }
  function precalculateDisplacements(distanceToBackdrop = DISTANCE_TO_BACKDROP, glassThickness = GLASS_THICKNESS, surface = convexSquircle, refractiveIndex = REFRACTIVE_INDEX, samples = RADIAL_SAMPLE_COUNT) {
    const ratio = 1 / refractiveIndex;
    const refract = (normalX, normalY) => {
      const discriminant = 1 - ratio * ratio * (1 - normalY * normalY);
      if (discriminant < 0) return null;
      const root = Math.sqrt(discriminant);
      return [
        -(ratio * normalY + root) * normalX,
        ratio - (ratio * normalY + root) * normalY
      ];
    };
    return Array.from({ length: samples }, (_, index) => {
      const distanceFromSide = index / samples;
      const height = surface(distanceFromSide);
      const delta = 1e-4;
      const derivative = (surface(distanceFromSide + delta) - height) / delta;
      const normalLength = Math.hypot(derivative, 1);
      const refracted = refract(-derivative / normalLength, -1 / normalLength);
      if (!refracted) return 0;
      const depth = height * glassThickness + distanceToBackdrop;
      return refracted[0] * (depth / refracted[1]);
    });
  }
  function defaultProfile() {
    if (!profile) {
      const displacements = precalculateDisplacements();
      profile = { displacements, maximumDisplacement: Math.max(...displacements.map(Math.abs)) };
    }
    return profile;
  }
  function createRefractionMap(shape) {
    const pixelRatio = Math.max(1, window.devicePixelRatio || 1);
    const radius = clamp(shape.radius, 2, Math.min(shape.width, shape.height) / 2);
    const bezelWidth = Math.max(2, radius * 0.75);
    const { displacements, maximumDisplacement } = defaultProfile();
    return {
      displacement: imageDataUrl(createDisplacementMap(
        shape.width,
        shape.height,
        radius,
        bezelWidth,
        maximumDisplacement,
        displacements,
        pixelRatio
      )),
      maximumDisplacement
    };
  }
  function createDisplacementMap(width, height, radius, bezelWidth, maximumDisplacement, displacements, pixelRatio) {
    const canvasWidth = Math.max(1, Math.round(width * pixelRatio));
    const canvasHeight = Math.max(1, Math.round(height * pixelRatio));
    const image = new ImageData(canvasWidth, canvasHeight);
    new Uint32Array(image.data.buffer).fill(4278222976);
    const scaledRadius = radius * pixelRatio;
    const scaledBezel = bezelWidth * pixelRatio;
    const radiusSquared = scaledRadius ** 2;
    const outerSquared = (scaledRadius + 1) ** 2;
    const innerSquared = (scaledRadius - scaledBezel) ** 2;
    const middleWidth = canvasWidth - scaledRadius * 2;
    const middleHeight = canvasHeight - scaledRadius * 2;
    for (let y = 0; y < canvasHeight; y += 1) {
      for (let x = 0; x < canvasWidth; x += 1) {
        const left = x < scaledRadius;
        const right = x >= canvasWidth - scaledRadius;
        const top2 = y < scaledRadius;
        const bottom = y >= canvasHeight - scaledRadius;
        const offsetX = left ? x - scaledRadius : right ? x - scaledRadius - middleWidth : 0;
        const offsetY = top2 ? y - scaledRadius : bottom ? y - scaledRadius - middleHeight : 0;
        const distanceSquared = offsetX * offsetX + offsetY * offsetY;
        if (distanceSquared > outerSquared || distanceSquared < innerSquared) continue;
        const distance = Math.sqrt(distanceSquared);
        if (!distance) continue;
        const antiAlias = distanceSquared < radiusSquared ? 1 : 1 - (distance - scaledRadius);
        const distanceFromBorder = scaledRadius - distance;
        const sample = Math.floor(distanceFromBorder / scaledBezel * displacements.length);
        const magnitude = displacements[sample] ?? 0;
        const normalizedX = -(offsetX / distance) * magnitude / maximumDisplacement;
        const normalizedY = -(offsetY / distance) * magnitude / maximumDisplacement;
        const index = (y * canvasWidth + x) * 4;
        image.data[index] = 128 + normalizedX * 127 * antiAlias;
        image.data[index + 1] = 128 + normalizedY * 127 * antiAlias;
        image.data[index + 2] = 0;
        image.data[index + 3] = 255;
      }
    }
    return image;
  }
  function imageDataUrl(image) {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) return "";
    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/png");
  }
  function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
  }
  var REFRACTIVE_INDEX, RADIAL_SAMPLE_COUNT, DISTANCE_TO_BACKDROP, GLASS_THICKNESS, profile;
  var init_liquid_optics = __esm({
    "src/components/liquid-optics.ts"() {
      "use strict";
      REFRACTIVE_INDEX = 1.5;
      RADIAL_SAMPLE_COUNT = 128;
      DISTANCE_TO_BACKDROP = 55;
      GLASS_THICKNESS = 63;
      profile = null;
    }
  });

  // src/components/glass.ts
  function measure(element) {
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1 || rect.bottom < 0 || rect.top > innerHeight) return null;
    let opacity = 1;
    for (let node = element; node && opacity > 0.02; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility === "hidden" || style.display === "none") return null;
      opacity *= Number(style.opacity);
    }
    if (opacity <= 0.02) return null;
    const top2 = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    if (!top2 || !(element.contains(top2) || top2.contains(element))) return null;
    const scale = rect.width / Math.max(1, element.offsetWidth);
    const radius = cornerRadius(getComputedStyle(element).borderTopLeftRadius, element.offsetWidth, element.offsetHeight) * scale;
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height, radius, opacity, glint: 0 };
  }
  function cornerRadius(value, width, height) {
    const radius = value.endsWith("%") ? Math.min(width, height) * Number.parseFloat(value) / 100 : Number.parseFloat(value) || 0;
    return Math.min(radius, width / 2, height / 2);
  }
  var GLASS_SELECTOR, REFRACTION, FROST, SATURATION, SETTLE_MS, GlassSystem;
  var init_glass = __esm({
    "src/components/glass.ts"() {
      "use strict";
      init_hdr_glass();
      init_liquid_optics();
      GLASS_SELECTOR = "[data-glass]";
      REFRACTION = 0.5;
      FROST = 1.2;
      SATURATION = 1.6;
      SETTLE_MS = 700;
      GlassSystem = class extends HTMLElement {
        defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        /** Filters by shape, removed again once no control has that shape. */
        filters = /* @__PURE__ */ new Map();
        tracked = /* @__PURE__ */ new Map();
        hdr = new HdrRimLayer(() => this.wake());
        resizeObserver = new ResizeObserver((entries) => {
          entries.forEach((entry) => this.refract(entry.target));
          this.wake();
        });
        /** Added or removed controls are picked up here; class and visibility changes only re-measure. */
        mutationObserver = new MutationObserver((records) => {
          let scan = false;
          let moved = false;
          const includesGlass = (node) => node instanceof Element && (node.matches(GLASS_SELECTOR) || node.querySelector(GLASS_SELECTOR));
          for (const record of records) {
            if (record.type === "childList") {
              scan ||= [...record.addedNodes, ...record.removedNodes].some(includesGlass);
            } else if (record.target === document.body) {
              const reduced = document.body.classList.contains("reduce-transparency");
              if (reduced !== this.reducedTransparency) {
                this.reducedTransparency = reduced;
                if (reduced) this.clearFilters();
                else this.tracked.forEach((_, element) => this.refract(element));
              }
              if (this.hdr.active) moved = true;
            } else if (this.hdr.active && !moved && includesGlass(record.target)) {
              moved = true;
            }
          }
          if (scan) this.scan();
          if (scan || moved) this.wake();
        });
        listeners = null;
        stopWatchingDpr = null;
        reducedTransparency = false;
        hovered = null;
        pointer = { x: -1e4, y: -1e4 };
        smoothPointer = { x: -1e4, y: -1e4 };
        /** Until then the pointer light keeps easing. */
        settleUntil = 0;
        /** Until then every frame re-measures where the controls are. */
        measureUntil = 0;
        frame = 0;
        /** Time of the last tick, so the easing below covers the same ground per second at 60 Hz and at 120 Hz. */
        lastTick = 0;
        nextFilterId = 1;
        connectedCallback() {
          this.defs.classList.add("glass-filters");
          this.defs.setAttribute("aria-hidden", "true");
          this.defs.innerHTML = "<defs></defs>";
          this.append(this.defs, this.hdr.canvas);
          this.reducedTransparency = document.body.classList.contains("reduce-transparency");
          this.hdr.connect();
          this.scan();
          this.watchDpr();
          this.mutationObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
          this.listeners = new AbortController();
          const { signal } = this.listeners;
          document.addEventListener("pointermove", this.onPointerMove, { passive: true, capture: true, signal });
          document.addEventListener("pointerdown", this.wake, { passive: true, capture: true, signal });
          document.addEventListener("pointerup", this.wake, { passive: true, capture: true, signal });
          document.addEventListener("pointerleave", this.onPointerLeave, { signal });
          document.addEventListener("toggle", this.wake, { capture: true, signal });
          document.addEventListener("close", this.wake, { capture: true, signal });
          window.addEventListener("scroll", this.wake, { passive: true, capture: true, signal });
          window.addEventListener("resize", this.wake, { signal });
          this.wake();
        }
        disconnectedCallback() {
          this.resizeObserver.disconnect();
          this.mutationObserver.disconnect();
          this.stopWatchingDpr?.();
          this.stopWatchingDpr = null;
          this.listeners?.abort();
          this.listeners = null;
          cancelAnimationFrame(this.frame);
          this.frame = 0;
          this.hdr.disconnect();
          this.filters.clear();
          this.tracked.clear();
        }
        /** Picks up glass controls added since the last look and forgets removed ones. */
        scan() {
          document.querySelectorAll(GLASS_SELECTOR).forEach((element) => {
            if (this.tracked.has(element)) return;
            this.tracked.set(element, { shapeKey: "", glint: 0 });
            this.resizeObserver.observe(element);
          });
          this.tracked.forEach((state, element) => {
            if (element.isConnected) return;
            this.tracked.delete(element);
            this.resizeObserver.unobserve(element);
            this.release(state.shapeKey);
          });
        }
        /** Points the control's backdrop at a filter built for its exact size and corner radius. */
        refract(element) {
          if (document.body.classList.contains("reduce-transparency")) return;
          const state = this.tracked.get(element);
          const width = element.offsetWidth;
          const height = element.offsetHeight;
          if (!state || !width || !height) return;
          const radius = cornerRadius(getComputedStyle(element).borderTopLeftRadius, width, height);
          const shape = { width, height, radius };
          const key = opticalShapeKey(shape);
          if (state.shapeKey === key) return;
          const filter = this.filters.get(key) ?? this.createFilter(shape, key);
          filter.uses += 1;
          this.release(state.shapeKey);
          state.shapeKey = key;
          element.style.setProperty("--glass-backdrop", `url("#${filter.id}") saturate(${SATURATION}) brightness(1.04)`);
          element.dataset.glassFilter = filter.id;
        }
        createFilter(shape, key) {
          const map = createRefractionMap(shape);
          const id = `glass-refraction-${this.nextFilterId++}`;
          const bend = Math.min(map.maximumDisplacement, shape.radius * 3) * REFRACTION;
          this.defs.firstElementChild.insertAdjacentHTML("beforeend", `
            <filter id="${id}" color-interpolation-filters="sRGB" data-shape="${key}">
                <feGaussianBlur in="SourceGraphic" stdDeviation="${FROST}" result="frost"></feGaussianBlur>
                <feImage href="${map.displacement}" x="0" y="0" width="${shape.width}" height="${shape.height}" preserveAspectRatio="none" result="bend"></feImage>
                <feDisplacementMap in="frost" in2="bend" scale="${bend.toFixed(2)}" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>
            </filter>`);
          const filter = { id, element: this.defs.firstElementChild.lastElementChild, uses: 0 };
          this.filters.set(key, filter);
          return filter;
        }
        /** Drops a filter (and its displacement map) once no control uses its shape. */
        release(key) {
          const filter = key ? this.filters.get(key) : void 0;
          if (!filter) return;
          filter.uses -= 1;
          if (filter.uses > 0) return;
          filter.element.remove();
          this.filters.delete(key);
        }
        /** Drops all SVG refraction filters when transparency is disabled. */
        clearFilters() {
          this.tracked.forEach((state, element) => {
            if (!state.shapeKey) return;
            this.release(state.shapeKey);
            state.shapeKey = "";
            element.style.removeProperty("--glass-backdrop");
            delete element.dataset.glassFilter;
          });
        }
        /** Rebuilds refraction maps when the window moves between displays with different pixel densities. */
        watchDpr() {
          this.stopWatchingDpr?.();
          const media = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
          const onChange = () => {
            this.watchDpr();
            if (!this.reducedTransparency) this.tracked.forEach((_, element) => this.refract(element));
            this.wake();
          };
          media.addEventListener("change", onChange, { once: true });
          this.stopWatchingDpr = () => media.removeEventListener("change", onChange);
        }
        onPointerMove = (event) => {
          this.pointer = { x: event.clientX, y: event.clientY };
          const element = event.target instanceof Element ? event.target.closest(GLASS_SELECTOR) : null;
          if (element !== this.hovered) {
            this.hovered = element;
            if (this.smoothPointer.x < -1e3) this.smoothPointer = { ...this.pointer };
            this.wake();
          }
          if (element && !this.reducedTransparency) {
            const rect = element.getBoundingClientRect();
            element.style.setProperty("--glint-x", `${event.clientX - rect.left}px`);
            element.style.setProperty("--glint-y", `${event.clientY - rect.top}px`);
          }
          this.ease();
        };
        onPointerLeave = () => {
          this.hovered = null;
          this.wake();
        };
        /** The layout may have changed: re-measure for a moment; the loop stops by itself once nothing moves. */
        wake = () => {
          if (!this.hdr.active) return;
          this.measureUntil = performance.now() + SETTLE_MS;
          this.ease();
        };
        /** Only the pointer moved: the light eases towards it over rims already measured. */
        ease() {
          if (!this.hdr.active) return;
          this.settleUntil = performance.now() + SETTLE_MS;
          if (!this.frame) this.frame = requestAnimationFrame(this.tick);
        }
        tick = (time) => {
          this.frame = 0;
          if (!this.hdr.active) return;
          const frames = this.lastTick ? Math.min(Math.max((time - this.lastTick) / (1e3 / 60), 0), 6) : 1;
          this.lastTick = time;
          const follow = 1 - (1 - 0.35) ** frames;
          const fade = 1 - (1 - 0.2) ** frames;
          this.smoothPointer.x += (this.pointer.x - this.smoothPointer.x) * follow;
          this.smoothPointer.y += (this.pointer.y - this.smoothPointer.y) * follow;
          let moving = Math.abs(this.pointer.x - this.smoothPointer.x) + Math.abs(this.pointer.y - this.smoothPointer.y) > 0.5;
          const remeasure = time < this.measureUntil;
          const rims = [];
          this.tracked.forEach((state, element) => {
            const target = element === this.hovered ? 1 : 0;
            state.glint += (target - state.glint) * fade;
            if (Math.abs(target - state.glint) > 0.01) moving = true;
            if (rims.length >= MAX_RIMS) return;
            if (remeasure || state.rim === void 0) state.rim = measure(element);
            if (state.rim) rims.push({ ...state.rim, glint: state.glint });
          });
          this.hdr.update(rims, this.smoothPointer);
          if (moving || time < this.settleUntil || remeasure) this.frame = requestAnimationFrame(this.tick);
          else this.lastTick = 0;
        };
      };
    }
  });

  // src/components/search-box.ts
  function siteRow(site) {
    return { kind: "site", title: site.title, subtitle: `${site.host} \xB7 \u8FD1\u671F\u5E38\u8BBF\u95EE`, url: site.url };
  }
  function rowIcon(row) {
    if (row.kind === "web") return `<span class="row-icon row-icon-plain">${ICONS.search}</span>`;
    if (row.kind === "recent") return `<span class="row-icon row-icon-plain">${ICONS.clock}</span>`;
    if (row.kind === "url") return `<span class="row-icon row-icon-plain">${ICONS.open}</span>`;
    if (row.kind === "bookmark") return siteIcon({ url: row.url, name: row.title, bookmark: row.bookmark }, "row-icon", ROW_ICON_SIZE);
    return siteIcon({ url: row.url, name: row.title }, "row-icon", ROW_ICON_SIZE);
  }
  function matchScore(query, name, url) {
    const host = hostOf(url).toLowerCase();
    const title = name.toLowerCase();
    if (host.startsWith(query) || title.startsWith(query)) return 3;
    if (host.includes(query) || title.includes(query)) return 2;
    return url.toLowerCase().includes(query) ? 1 : 0;
  }
  var ENGINES, SHORTCUT_LABEL, ENGINE_ORDER, GROUP_TITLES, ROW_ICON_SIZE, SearchBox;
  var init_search_box = __esm({
    "src/components/search-box.ts"() {
      "use strict";
      init_history();
      init_store();
      init_utils();
      init_bookmark_actions();
      init_base();
      init_icons();
      init_ui_layer();
      init_site_icon();
      ENGINES = {
        google: { label: "Google", url: "https://www.google.com/search?q=" },
        bing: { label: "Bing", url: "https://www.bing.com/search?q=" },
        baidu: { label: "\u767E\u5EA6", url: "https://www.baidu.com/s?wd=" },
        duckduckgo: { label: "DuckDuckGo", url: "https://duckduckgo.com/?q=" }
      };
      SHORTCUT_LABEL = /mac|iphone|ipad|ios/i.test(navigator.userAgentData?.platform ?? navigator.platform) ? "\u2318K" : "Ctrl K";
      ENGINE_ORDER = Object.keys(ENGINES);
      GROUP_TITLES = { url: "\u7F51\u5740", bookmark: "\u4E66\u7B7E", site: "\u5E38\u8BBF\u95EE", web: "\u641C\u7D22\u7F51\u7EDC", recent: "\u6700\u8FD1\u641C\u7D22" };
      ROW_ICON_SIZE = 20;
      SearchBox = class extends StoreElement {
        observedChanges = ["settings.layout", "bookmarks", "folders", "recentSearches"];
        engine = "google";
        rows = [];
        selected = 0;
        sites = [];
        /** Shown by the keyboard shortcut while the setting keeps the field hidden. */
        summoned = false;
        scan = 0;
        showRecent = false;
        connectedCallback() {
          historyChanges.addEventListener("clear", this.clearHistory);
          this.addEventListener("focusout", this.onFocusOut);
          super.connectedCallback();
        }
        disconnectedCallback() {
          super.disconnectedCallback();
          historyChanges.removeEventListener("clear", this.clearHistory);
          this.removeEventListener("focusout", this.onFocusOut);
          ++this.scan;
        }
        onFocusOut = (event) => {
          if (this.contains(event.relatedTarget)) return;
          this.closeResults();
          if (this.summoned && !this.input.value) {
            this.summoned = false;
            this.render();
          }
        };
        clearHistory = () => {
          ++this.scan;
          this.sites = [];
          this.renderResults(true);
          if (this.hasFocus && this.showRecent) void this.loadSites();
        };
        render() {
          const { showSearch } = appStore.state.settings.layout;
          if (showSearch) this.summoned = false;
          this.hidden = !showSearch && !this.summoned;
          const changed = this.showRecent !== appStore.state.settings.layout.showRecent;
          this.showRecent = appStore.state.settings.layout.showRecent;
          if (changed && !this.showRecent) {
            ++this.scan;
            this.sites = [];
            clearHistoryCache();
          }
          if (this.querySelector(".search-field")) {
            this.renderResults(true);
            if (changed && this.hasFocus && this.showRecent) void this.loadSites();
            return;
          }
          this.innerHTML = `
            <search class="search-box">
                <label class="glass search-field" data-glass>
                    ${ICONS.search}
                    <span class="search-input">
                        <span class="search-ghost" aria-hidden="true"><span class="ghost-typed"></span><span class="ghost-rest"></span></span>
                        <input type="text" autocomplete="off" spellcheck="false" placeholder="\u641C\u7D22\u6216\u8F93\u5165\u7F51\u5740" aria-label="\u641C\u7D22\u6216\u8F93\u5165\u7F51\u5740"
                            role="combobox" aria-expanded="false" aria-controls="search-results" aria-autocomplete="list"
                            aria-keyshortcuts="${SHORTCUT_LABEL === "\u2318K" ? "Meta+K" : "Control+K"} /">
                    </span>
                    <button class="search-engine" type="button" tabindex="-1" title="\u5207\u6362\u641C\u7D22\u5F15\u64CE\uFF08Tab\uFF09"></button>
                    <kbd class="search-shortcut">${SHORTCUT_LABEL}</kbd>
                </label>
                <div class="glass-panel search-results" id="search-results" role="listbox" aria-label="\u641C\u7D22\u5EFA\u8BAE" hidden></div>
            </search>`;
          this.bind();
        }
        /** Puts the caret in the field, showing it first when the setting hides it. */
        focusField() {
          if (this.hidden) {
            this.summoned = true;
            this.hidden = false;
          }
          this.input.focus();
        }
        get hasFocus() {
          return this.contains(document.activeElement);
        }
        get input() {
          return this.querySelector(".search-field input");
        }
        get results() {
          return this.querySelector(".search-results");
        }
        bind() {
          const input = this.input;
          input.addEventListener("focus", this.onFocus);
          input.addEventListener("input", () => {
            this.selected = 0;
            this.renderResults();
          });
          input.addEventListener("keydown", this.onKeyDown);
          this.results.addEventListener("pointerdown", (event) => event.preventDefault());
          this.results.addEventListener("click", (event) => {
            const target = event.target;
            const row = target.closest("[data-index]");
            if (!row) return;
            const item = this.rows[Number(row.dataset.index)];
            if (target.closest(".row-remove") && item?.kind === "recent") {
              void this.forget(item.query);
              return;
            }
            this.activate(Number(row.dataset.index), event.metaKey || event.ctrlKey);
          });
          this.results.addEventListener("pointermove", (event) => {
            const row = event.target.closest("[data-index]");
            const index = row ? Number(row.dataset.index) : -1;
            if (index >= 0 && index !== this.selected) this.select(index);
          });
          const engine = this.querySelector(".search-engine");
          engine.addEventListener("pointerdown", (event) => event.preventDefault());
          engine.addEventListener("click", () => this.cycleEngine(1));
        }
        onFocus = () => {
          this.engine = appStore.state.settings.layout.searchEngine;
          this.selected = 0;
          this.renderResults();
          if (appStore.state.settings.layout.showRecent && !this.sites.length) void this.loadSites();
        };
        /** Frequent sites join the suggestions once history has been read; without history access they simply stay out. */
        async loadSites() {
          try {
            const token = ++this.scan;
            const sites = await loadRecentSites();
            if (token !== this.scan || !this.showRecent) return;
            this.sites = sites;
          } catch {
            return;
          }
          this.renderResults(true);
        }
        async forget(query) {
          try {
            await appStore.removeRecentSearch(query);
          } catch (error) {
            notifyError(error);
          }
        }
        onKeyDown = (event) => {
          if (event.isComposing) return;
          const input = this.input;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (this.rows.length) this.select((this.selected + (event.key === "ArrowDown" ? 1 : -1) + this.rows.length) % this.rows.length);
          } else if (event.key === "Enter") {
            event.preventDefault();
            this.activate(this.selected, event.metaKey || event.ctrlKey);
          } else if (event.key === "Tab" && !event.shiftKey && input.value.trim()) {
            event.preventDefault();
            this.cycleEngine(1);
          } else if (event.key === "ArrowRight" && this.ghostRest() && input.selectionStart === input.value.length) {
            event.preventDefault();
            input.value += this.ghostRest();
            this.selected = 0;
            this.renderResults();
          } else if (event.key === "Delete" && event.shiftKey && this.rows[this.selected]?.kind === "recent") {
            event.preventDefault();
            const row = this.rows[this.selected];
            if (row.kind === "recent") void this.forget(row.query);
          } else if (event.key === "Escape") {
            event.preventDefault();
            if (input.value) {
              input.value = "";
              this.renderResults();
            } else {
              input.blur();
            }
          }
        };
        buildRows() {
          const raw = this.input.value.trim();
          const query = raw.toLowerCase();
          const rows = [];
          const engine = ENGINES[this.engine].label;
          const showSites = appStore.state.settings.layout.showRecent;
          if (!query) {
            if (showSites) this.sites.slice(0, 4).forEach((site) => rows.push(siteRow(site)));
            appStore.state.recentSearches.slice(0, 5).forEach((item) => rows.push({ kind: "recent", title: item, subtitle: "", query: item }));
            return rows;
          }
          const url = addressFromInput(raw);
          if (url) rows.push({ kind: "url", title: hostOf(url) || url, subtitle: url, url });
          const bookmarks = appStore.state.bookmarks.map((bookmark) => ({ bookmark, score: matchScore(query, bookmarkName(bookmark), bookmark.url) })).filter((item) => item.score > 0).sort((left, right) => right.score - left.score).slice(0, 5);
          bookmarks.forEach(({ bookmark }) => rows.push({
            kind: "bookmark",
            title: bookmarkName(bookmark),
            subtitle: `${hostOf(bookmark.url)}${bookmark.folder !== ROOT_FOLDER ? ` \xB7 ${folderLabel(bookmark.folder)}` : ""}`,
            url: bookmark.url,
            bookmark
          }));
          if (showSites) {
            const bookmarkedHosts = new Set(bookmarks.map(({ bookmark }) => siteKey(bookmark.url)));
            this.sites.filter((site) => !bookmarkedHosts.has(site.host) && matchScore(query, site.title, site.url) > 0).slice(0, 3).forEach((site) => rows.push(siteRow(site)));
          }
          rows.push({ kind: "web", title: raw, subtitle: `\u5728 ${engine} \u4E2D\u641C\u7D22`, query: raw });
          appStore.state.recentSearches.filter((item) => item.toLowerCase().includes(query) && item.toLowerCase() !== query).slice(0, 4).forEach((item) => rows.push({ kind: "recent", title: item, subtitle: "", query: item }));
          return rows;
        }
        renderResults(preserve = false) {
          if (!this.hasFocus) return;
          const previous = this.rows[this.selected];
          this.rows = this.buildRows();
          if (preserve && previous) {
            const key = (row) => row.kind === "bookmark" ? String(row.bookmark.id) : "url" in row ? row.url : row.query;
            const index = this.rows.findIndex((row) => row.kind === previous.kind && key(row) === key(previous));
            this.selected = Math.max(0, index);
          }
          this.selected = Math.min(this.selected, Math.max(0, this.rows.length - 1));
          this.results.innerHTML = [...Map.groupBy(this.rows.entries(), ([, row]) => row.kind)].map(([kind, entries]) => `
            <div role="group" aria-labelledby="search-group-${kind}">
                <h3 class="search-heading" id="search-group-${kind}" role="presentation">${GROUP_TITLES[kind]}</h3>
                ${entries.map(([index, row]) => `
                    <div class="search-row" role="option" id="search-option-${index}" data-index="${index}" aria-selected="false">
                        ${rowIcon(row)}
                        <span class="row-text"><strong>${escapeHtml(row.title)}</strong>${row.subtitle ? `<small>${escapeHtml(row.subtitle)}</small>` : ""}</span>
                        ${row.kind === "recent" ? '<button class="row-remove" type="button" tabindex="-1" aria-hidden="true" title="\u5220\u9664\uFF08Shift+Delete\uFF09">\u5220\u9664</button>' : ""}
                    </div>`).join("")}
            </div>`).join("");
          this.results.hidden = !this.rows.length;
          this.input.setAttribute("aria-expanded", String(!this.results.hidden));
          bindSiteIcons(this.results);
          this.syncEngine();
          this.select(this.selected);
        }
        closeResults() {
          this.results.hidden = true;
          this.results.replaceChildren();
          this.rows = [];
          this.input.setAttribute("aria-expanded", "false");
          this.input.removeAttribute("aria-activedescendant");
          this.querySelector(".ghost-typed").textContent = "";
          this.querySelector(".ghost-rest").textContent = "";
        }
        select(index) {
          this.selected = index;
          this.results.querySelectorAll(".search-row").forEach((row) => {
            const active = Number(row.dataset.index) === index;
            row.classList.toggle("is-selected", active);
            row.setAttribute("aria-selected", String(active));
            if (active) row.scrollIntoView({ block: "nearest" });
          });
          if (this.rows[index]) this.input.setAttribute("aria-activedescendant", `search-option-${index}`);
          else this.input.removeAttribute("aria-activedescendant");
          const rest = this.ghostRest();
          this.querySelector(".ghost-typed").textContent = rest ? this.input.value : "";
          this.querySelector(".ghost-rest").textContent = rest;
        }
        /** Inline completion of the top hit's host name, accepted with →. */
        ghostRest() {
          const typed = this.input.value;
          const row = this.rows[this.selected];
          if (this.selected !== 0 || !typed || /\s/.test(typed) || !row || row.kind !== "bookmark" && row.kind !== "site") return "";
          const host = hostOf(row.url);
          return host.toLowerCase().startsWith(typed.toLowerCase()) && host.length > typed.length ? host.slice(typed.length) : "";
        }
        activate(index, background) {
          const row = this.rows[index];
          if (!row) {
            const query = this.input.value.trim();
            if (query) void this.search(query, background);
            return;
          }
          if (row.kind === "web" || row.kind === "recent") {
            void this.search(row.query, background);
            return;
          }
          void this.go(row.url, background, appStore.state.settings.layout.openInNewTab || new URL(row.url).protocol === "chrome-extension:");
        }
        /** ⌘/Ctrl+Enter or ⌘/Ctrl-click opens the result in a background tab and keeps this page. */
        async go(url, background, newTab = false) {
          if (!background && !newTab) {
            window.location.href = url;
            return;
          }
          const input = this.input.value;
          if (!await openInNewTab(url, background) || this.input.value !== input) return;
          this.input.value = "";
          this.input.blur();
        }
        /** A failed save of the recent search never stops the search itself. */
        async search(query, background = false) {
          const target = `${ENGINES[this.engine].url}${encodeURIComponent(query.toWellFormed())}`;
          if (appStore.state.settings.layout.saveSearches) {
            try {
              await appStore.saveRecentSearch(query);
            } catch {
            }
          }
          await this.go(target, background);
        }
        cycleEngine(step) {
          const index = ENGINE_ORDER.indexOf(this.engine);
          this.engine = ENGINE_ORDER[(index + step + ENGINE_ORDER.length) % ENGINE_ORDER.length];
          this.renderResults();
        }
        syncEngine() {
          const button = this.querySelector(".search-engine");
          button.textContent = ENGINES[this.engine].label;
          button.setAttribute("aria-label", `\u641C\u7D22\u5F15\u64CE\uFF1A${ENGINES[this.engine].label}\uFF0C\u70B9\u6309\u6216\u6309 Tab \u5207\u6362`);
        }
      };
    }
  });

  // src/components/wallpaper-framing.ts
  function isDefault(framing) {
    return Math.abs(framing.scale - 1) < 1e-3 && Math.abs(framing.x - 0.5) < 1e-3 && Math.abs(framing.y - 0.5) < 1e-3;
  }
  function sameFraming(left, right) {
    return Math.abs(left.scale - right.scale) < 1e-3 && Math.abs(left.x - right.x) < 1e-3 && Math.abs(left.y - right.y) < 1e-3;
  }
  function clamp2(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
  }
  function round(value) {
    return Math.round(value * 1e4) / 1e4;
  }
  function resist(value, delta, range, size) {
    if (range.max - range.min < 1) {
      const inward = value > range.max && delta < 0 || value < range.min && delta > 0;
      return inward ? Math.sign(delta) * Math.min(Math.abs(delta), Math.abs(value - range.max)) : 0;
    }
    const outward = value >= range.max && delta > 0 || value <= range.min && delta < 0;
    if (!outward) return delta;
    const overshoot = value > range.max ? value - range.max : value < range.min ? range.min - value : 0;
    return delta * 0.5 * Math.max(0, 1 - overshoot / (size * 0.3));
  }
  function rubberBand(requested, minimum) {
    if (requested > MAX_SCALE) return MAX_SCALE * Math.exp(stretch(Math.log(requested / MAX_SCALE), STRETCH_OVER));
    if (requested < minimum) return minimum * Math.exp(-stretch(Math.log(minimum / requested), STRETCH_UNDER));
    return requested;
  }
  function unstretch(scale, minimum) {
    if (scale > MAX_SCALE) return MAX_SCALE * Math.exp(release(Math.log(scale / MAX_SCALE), STRETCH_OVER));
    if (scale < minimum) return minimum * Math.exp(-release(Math.log(minimum / scale), STRETCH_UNDER));
    return scale;
  }
  function stretch(overshoot, limit) {
    return limit * (1 - 1 / (overshoot / limit + 1));
  }
  function release(shown, limit) {
    const ratio = Math.min(shown / limit, 0.999);
    return limit * (1 / (1 - ratio) - 1);
  }
  function isControl(target) {
    return target instanceof Element && Boolean(target.closest("a, button, input, label, select, textarea, [data-glass], bookmark-index, search-box, status-strip, dashboard-header, backup-toast, settings-panel, bookmark-dialog, .context-menu"));
  }
  var MAX_SCALE, SNAP, PINCH_UNITS, MAX_PINCH_STEP, GESTURE_END_MS, COAST_STEPS, STRETCH_OVER, STRETCH_UNDER, STIFFNESS, DAMPING, WallpaperFramer;
  var init_wallpaper_framing = __esm({
    "src/components/wallpaper-framing.ts"() {
      "use strict";
      init_ui_layer();
      MAX_SCALE = 5;
      SNAP = 0.05;
      PINCH_UNITS = 100;
      MAX_PINCH_STEP = 30;
      GESTURE_END_MS = 140;
      COAST_STEPS = 3;
      STRETCH_OVER = Math.log(1.35);
      STRETCH_UNDER = Math.log(1 / 0.75);
      STIFFNESS = 260;
      DAMPING = 30;
      WallpaperFramer = class {
        constructor(surface, callbacks) {
          this.surface = surface;
          this.callbacks = callbacks;
        }
        surface;
        callbacks;
        view = { scale: 1, x: 0, y: 0 };
        /** The scale the fingers ask for; the view shows it stretched by `rubberBand` past the limits. */
        requestedScale = 1;
        velocity = { scale: 0, x: 0, y: 0 };
        target = null;
        focus = { x: innerWidth / 2, y: innerHeight / 2 };
        gestureTimer = 0;
        frame = 0;
        lastTime = 0;
        interacting = false;
        /** Size of the last two-finger scroll step, to tell the trackpad's coasting (shrinking steps) from the fingers. */
        lastPan = 0;
        /** How many steps in a row have shrunk; one alone is just an uneven finger. */
        shrinkingSteps = 0;
        /** Coasting carried the picture past an edge: the rest of the coast is swallowed while it springs back. */
        coasting = false;
        coastTimer = 0;
        reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        connect() {
          window.addEventListener("wheel", this.onWheel, { passive: false, capture: true });
          document.addEventListener("dblclick", this.onDoubleClick);
        }
        disconnect() {
          window.removeEventListener("wheel", this.onWheel, true);
          document.removeEventListener("dblclick", this.onDoubleClick);
          window.clearTimeout(this.coastTimer);
          this.stop();
        }
        /** Springs back to the default framing (the settings window's “重置取景”). */
        reset() {
          if (!isDefault(this.framing)) this.settleTo({ scale: 1, x: 0, y: 0 });
        }
        /** True from the first pinch or scroll until the spring has settled. */
        get busy() {
          return this.interacting || this.target !== null;
        }
        /** The current framing in window-independent terms. */
        get framing() {
          const box = this.box();
          const width = Math.max(1, this.view.scale * box.width);
          const height = Math.max(1, this.view.scale * box.height);
          return {
            scale: round(this.view.scale),
            x: round(clamp2((innerWidth / 2 - box.left - this.view.x) / width, 0, 1)),
            y: round(clamp2((innerHeight / 2 - box.top - this.view.y) / height, 0, 1))
          };
        }
        /** Shows a saved framing at once, fitted to the current window and picture. */
        show(framing) {
          this.stop();
          const box = this.box();
          const scale = clamp2(framing.scale, this.minScale(), MAX_SCALE);
          this.view = this.clamped({
            scale,
            x: innerWidth / 2 - box.left - framing.x * scale * box.width,
            y: innerHeight / 2 - box.top - framing.y * scale * box.height
          });
          this.apply();
          this.callbacks.coverage(this.coverage());
        }
        get media() {
          return this.surface.querySelector(".wallpaper-media");
        }
        onWheel = (event) => {
          if (hasOpenLayer()) return;
          const pinch = event.ctrlKey;
          if (!pinch && (isControl(event.target) || !this.canPan())) return;
          event.preventDefault();
          event.stopPropagation();
          if (pinch) {
            this.coasting = false;
            this.lastPan = 0;
          } else if (this.coastsOutward(event)) {
            return;
          }
          this.beginGesture();
          if (pinch) {
            const step = clamp2(event.deltaY, -MAX_PINCH_STEP, MAX_PINCH_STEP);
            this.focus = { x: event.clientX, y: event.clientY };
            this.requestedScale *= Math.exp(-step / PINCH_UNITS);
            this.view = this.zoomedAbout(this.view, rubberBand(this.requestedScale, this.minScale()), this.focus);
          } else {
            this.panBy(-event.deltaX, -event.deltaY);
          }
          this.apply();
          this.gestureTimer = window.setTimeout(() => {
            this.lastPan = 0;
            this.shrinkingSteps = 0;
            this.endGesture();
          }, GESTURE_END_MS);
        };
        /**
         * Chrome reports no gesture phases, so a flick's coasting arrives as ordinary
         * scroll steps that shrink one after another, for up to a second or two. Once
         * those steps carry the picture further past an edge, the spring starts at
         * once (as on iOS) and the remaining coast is swallowed, instead of the
         * picture hanging stretched until the coasting ends.
         */
        coastsOutward(event) {
          const size = Math.hypot(event.deltaX, event.deltaY);
          const shrinking = size > 0 && size < this.lastPan;
          this.shrinkingSteps = shrinking ? this.shrinkingSteps + 1 : 0;
          this.lastPan = size;
          if (this.coasting) {
            if (!shrinking) {
              this.coasting = false;
              window.clearTimeout(this.coastTimer);
              return false;
            }
            this.restartCoastTimer();
            return true;
          }
          if (!this.interacting || this.shrinkingSteps < COAST_STEPS || !this.pushesOutward(-event.deltaX, -event.deltaY)) return false;
          this.coasting = true;
          this.restartCoastTimer();
          window.clearTimeout(this.gestureTimer);
          this.endGesture();
          return true;
        }
        restartCoastTimer() {
          window.clearTimeout(this.coastTimer);
          this.coastTimer = window.setTimeout(() => {
            this.coasting = false;
            this.lastPan = 0;
            this.shrinkingSteps = 0;
          }, GESTURE_END_MS);
        }
        /**
         * True when the picture is already past an edge along the direction this
         * step mostly travels, and the step would take it further. A small sideways
         * drift does not count: it never moves an axis without slack (see `resist`).
         */
        pushesOutward(dx, dy) {
          const [rangeX, rangeY] = this.ranges(this.view.scale);
          const { x, y } = this.view;
          return Math.abs(dx) >= Math.abs(dy) ? x > rangeX.max + 0.5 && dx > 0 || x < rangeX.min - 0.5 && dx < 0 : y > rangeY.max + 0.5 && dy > 0 || y < rangeY.min - 0.5 && dy < 0;
        }
        /** Double-clicking an empty part of the screen returns to the default framing. */
        onDoubleClick = (event) => {
          if (hasOpenLayer() || isControl(event.target)) return;
          if (isDefault(this.framing)) return;
          this.settleTo({ scale: 1, x: 0, y: 0 });
        };
        /** Movement is possible on an axis where the picture is larger than the window, or while it is out of range. */
        canPan() {
          const [rangeX, rangeY] = this.ranges(this.view.scale);
          const outside = (value, range) => value < range.min - 0.5 || value > range.max + 0.5;
          return rangeX.max - rangeX.min > 1 || rangeY.max - rangeY.min > 1 || outside(this.view.x, rangeX) || outside(this.view.y, rangeY);
        }
        beginGesture() {
          window.clearTimeout(this.gestureTimer);
          cancelAnimationFrame(this.frame);
          this.frame = 0;
          this.target = null;
          this.velocity = { scale: 0, x: 0, y: 0 };
          this.requestedScale = unstretch(this.view.scale, this.minScale());
          this.interacting = true;
          this.surface.classList.add("is-framing");
        }
        endGesture = () => {
          this.interacting = false;
          const minimum = this.minScale();
          let scale = clamp2(this.view.scale, minimum, MAX_SCALE);
          if (scale / minimum - 1 < SNAP && scale - minimum < Math.abs(scale - 1)) scale = minimum;
          else if (Math.abs(scale - 1) < SNAP) scale = 1;
          this.settleTo(this.clamped(this.zoomedAbout(this.view, scale, this.focus)));
        };
        stop() {
          window.clearTimeout(this.gestureTimer);
          cancelAnimationFrame(this.frame);
          this.frame = 0;
          this.target = null;
          this.interacting = false;
          this.velocity = { scale: 0, x: 0, y: 0 };
          this.surface.classList.remove("is-framing");
        }
        /** The view scaled to `scale` with the point under `at` staying put. */
        zoomedAbout(view, scale, at) {
          const box = this.box();
          const ratio = scale / view.scale;
          return {
            scale,
            x: at.x - box.left - (at.x - box.left - view.x) * ratio,
            y: at.y - box.top - (at.y - box.top - view.y) * ratio
          };
        }
        /** Panning past an edge moves less and less, so the picture resists being dragged out of view. */
        panBy(dx, dy) {
          const [rangeX, rangeY] = this.ranges(this.view.scale);
          this.view = {
            scale: this.view.scale,
            x: this.view.x + resist(this.view.x, dx, rangeX, innerWidth),
            y: this.view.y + resist(this.view.y, dy, rangeY, innerHeight)
          };
        }
        /** The media layer's untransformed box in window coordinates. */
        box() {
          const media = this.media;
          return media ? { left: media.offsetLeft, top: media.offsetTop, width: media.offsetWidth, height: media.offsetHeight } : { left: 0, top: 0, width: innerWidth, height: innerHeight };
        }
        /** The scale at which the whole picture fits in the window. */
        minScale() {
          const box = this.box();
          return Math.min(1, innerWidth / box.width, innerHeight / box.height);
        }
        /**
         * Allowed offsets on each axis at `scale`. A picture larger than the window
         * (plus the blur margin, which must stay out of view) can move until an edge
         * meets the window; a smaller one stays centred.
         */
        ranges(scale) {
          const box = this.box();
          const bleed = Number(this.surface.dataset.bleed) || 0;
          const axis = (start, length, window2) => {
            const size = length * scale;
            if (size < window2 + bleed * 2) {
              const centred = (window2 - size) / 2 - start;
              return { min: centred, max: centred };
            }
            return { min: window2 + bleed - size - start, max: -bleed - start };
          };
          return [axis(box.left, box.width, innerWidth), axis(box.top, box.height, innerHeight)];
        }
        clamped(view) {
          const scale = clamp2(view.scale, this.minScale(), MAX_SCALE);
          const [rangeX, rangeY] = this.ranges(scale);
          return { scale, x: clamp2(view.x, rangeX.min, rangeX.max), y: clamp2(view.y, rangeY.min, rangeY.max) };
        }
        /** Share of the window the picture covers. */
        coverage() {
          const area = innerWidth * innerHeight;
          if (area <= 0) return 1;
          const box = this.box();
          const left = Math.max(0, box.left + this.view.x);
          const top2 = Math.max(0, box.top + this.view.y);
          const right = Math.min(innerWidth, box.left + this.view.x + box.width * this.view.scale);
          const bottom = Math.min(innerHeight, box.top + this.view.y + box.height * this.view.scale);
          return Math.max(0, right - left) * Math.max(0, bottom - top2) / area;
        }
        settleTo(target) {
          window.clearTimeout(this.gestureTimer);
          this.target = target;
          this.surface.classList.add("is-framing");
          if (this.reducedMotion.matches) {
            this.view = target;
            this.finish();
            return;
          }
          this.lastTime = performance.now();
          if (!this.frame) this.frame = requestAnimationFrame(this.step);
        }
        step = (time) => {
          this.frame = 0;
          const target = this.target;
          if (!target) return;
          let remaining = Math.min(0.064, (time - this.lastTime) / 1e3);
          this.lastTime = time;
          while (remaining > 0) {
            const dt = Math.min(remaining, 1 / 240);
            remaining -= dt;
            for (const key of ["scale", "x", "y"]) {
              const force = -STIFFNESS * (this.view[key] - target[key]) - DAMPING * this.velocity[key];
              this.velocity[key] += force * dt;
              this.view[key] += this.velocity[key] * dt;
            }
          }
          const settled = Math.abs(this.view.scale - target.scale) < 5e-4 && Math.abs(this.view.x - target.x) < 0.25 && Math.abs(this.view.y - target.y) < 0.25 && Math.abs(this.velocity.scale) < 5e-3 && Math.abs(this.velocity.x) + Math.abs(this.velocity.y) < 2;
          if (settled) {
            this.view = { ...target };
            this.finish();
            return;
          }
          this.apply();
          this.frame = requestAnimationFrame(this.step);
        };
        finish() {
          this.target = null;
          this.velocity = { scale: 0, x: 0, y: 0 };
          this.apply();
          this.surface.classList.remove("is-framing");
          this.callbacks.coverage(this.coverage());
          this.callbacks.save(this.framing);
        }
        apply() {
          const media = this.media;
          const { scale, x, y } = this.view;
          const resting = Math.abs(scale - 1) < 1e-4 && Math.abs(x) < 0.01 && Math.abs(y) < 0.01;
          if (media) media.style.transform = resting ? "" : `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
          this.surface.dataset.zoom = scale.toFixed(3);
        }
      };
    }
  });

  // src/components/settings-panel.ts
  function pane(name, title, body) {
    return `<section class="settings-pane" id="settings-pane-${name}" role="tabpanel" aria-labelledby="settings-tab-${name}" data-pane="${name}" hidden><h2 class="settings-pane-title">${title}</h2>${body}</section>`;
  }
  function group(title, body) {
    return `${title ? `<h3 class="settings-heading">${title}</h3>` : ""}<div class="settings-group">${body}</div>`;
  }
  function rowLabel(label, sub, id = "") {
    const ids = id ? { title: ` id="${id}-title"`, sub: ` id="${id}-sub"` } : { title: "", sub: "" };
    return `<span class="row-label"><span class="row-title"${ids.title}>${label}</span>${sub ? `<span class="row-sub"${ids.sub}>${sub}</span>` : ""}</span>`;
  }
  function describedBy(id, sub) {
    return `aria-labelledby="${id}-title"${sub ? ` aria-describedby="${id}-sub"` : ""}`;
  }
  function infoRow(label, sub, control) {
    return `<div class="setting-row">${rowLabel(label, sub)}${control}</div>`;
  }
  function segmentRow(name, label, value, options, sub = "", kind = "radio") {
    const id = `segment-${name}`;
    const items = options.map(([optionValue, optionLabel], index) => {
      const checked = optionValue === value;
      if (kind === "radio") {
        return `<label data-value="${optionValue}"><input class="visually-hidden" type="radio" name="${id}" value="${optionValue}" ${checked ? "checked" : ""}><span>${escapeHtml(optionLabel)}</span></label>`;
      }
      const focusable = checked || index === 0 && !options.some(([option]) => option === value);
      return `<button type="button" tabindex="${focusable ? 0 : -1}" class="${checked ? "is-active" : ""}" data-value="${optionValue}">${escapeHtml(optionLabel)}</button>`;
    }).join("");
    return `
        <div class="setting-row segment-row">
            ${rowLabel(label, sub, id)}
            <div class="segmented" role="${kind === "radio" ? "radiogroup" : "toolbar"}" ${describedBy(id, sub)} data-segment="${name}" data-kind="${kind}">${items}</div>
        </div>`;
  }
  function toggleRow(name, label, sub = "") {
    const id = `toggle-${name}`;
    return `<label class="setting-row toggle-row">${rowLabel(label, sub, id)}<span class="switch"><input type="checkbox" role="switch" data-toggle="${name}" ${describedBy(id, sub)}><span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span></span></label>`;
  }
  function rangeRow(name, label, value, min, max, unit, sub = "") {
    const id = `range-${name}`;
    return `
        <div class="setting-row">
            ${rowLabel(label, sub, id)}
            <span class="range-control">
                <input class="slider" type="range" name="${name}" min="${min}" max="${max}" value="${value}" data-unit="${unit}" aria-valuetext="${value}${unit}" ${describedBy(id, sub)}>
                <output aria-hidden="true">${value}${unit}</output>
            </span>
        </div>`;
  }
  function syncSlider(input) {
    const minimum = Number(input.min) || 0;
    const maximum = Number(input.max) || 100;
    const progress = maximum === minimum ? 0 : (Number(input.value) - minimum) / (maximum - minimum);
    input.style.setProperty("--progress", `${Math.max(0, Math.min(1, progress)) * 100}%`);
  }
  function wallpaperKind({ type, value }) {
    if (type === "video") return "video";
    if (type === "local") return value.startsWith("online") ? "online" : "image";
    return "";
  }
  function hdrDescription() {
    if (!isHdrDisplay()) return "\u5F53\u524D\u4E3A SDR \u5C4F\u5E55\uFF0C\u8FDE\u63A5 HDR \u5C4F\u5E55\u540E\u81EA\u52A8\u751F\u6548";
    const renderer = document.querySelector(".hdr-glass-layer")?.dataset.hdrRenderer;
    if (renderer === "webgpu") return "\u5F53\u524D\u5C4F\u5E55\u652F\u6301 HDR \xB7 WebGPU \u5DF2\u542F\u7528";
    if (renderer === "unavailable" || renderer === "lost") return "\u5F53\u524D\u5C4F\u5E55\u652F\u6301 HDR \xB7 \u6D4F\u89C8\u5668\u672A\u5F00\u653E WebGPU \u9AD8\u5149";
    return "\u5F53\u524D\u5C4F\u5E55\u652F\u6301 HDR";
  }
  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  }
  function formatDuration(seconds) {
    const total = Math.round(seconds);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }
  var PASTE_LABEL, PANES, SettingsPanel;
  var init_settings_panel = __esm({
    "src/components/settings-panel.ts"() {
      "use strict";
      init_backup_service();
      init_coordinator();
      init_media_store();
      init_storage();
      init_store();
      init_utils();
      init_wallpaper_service();
      init_base();
      init_wallpaper_framing();
      init_dashboard_header();
      init_hdr_glass();
      init_icons();
      init_search_box();
      init_ui_layer();
      PASTE_LABEL = SHORTCUT_LABEL === "\u2318K" ? "\u2318V" : "Ctrl+V";
      PANES = [
        ["appearance", "\u5916\u89C2"],
        ["widgets", "\u7EC4\u4EF6"],
        ["wallpaper", "\u58C1\u7EB8"],
        ["data", "\u6570\u636E"]
      ];
      SettingsPanel = class extends StoreElement {
        observedChanges = ["settings.appearance", "settings.wallpaper", "settings.layout", "bookmarks", "folders"];
        narrow = matchMedia("(max-width: 760px)");
        orient = () => this.querySelector(".settings-nav")?.setAttribute("aria-orientation", this.narrow.matches ? "horizontal" : "vertical");
        openState = false;
        activePane = "appearance";
        previewUrl = "";
        previewToken = 0;
        dataToken = 0;
        mediaUsageKey = "";
        stopWatchingDisplay = null;
        onHdrState = () => this.syncHdrDescription();
        connectedCallback() {
          super.connectedCallback();
          this.orient();
          this.narrow.addEventListener("change", this.orient);
          this.stopWatchingDisplay = onHdrDisplayChange(this.onHdrState);
          document.addEventListener("hdr-state", this.onHdrState);
          document.addEventListener("paste", this.onPaste);
        }
        open() {
          const dialog = this.dialog;
          if (this.openState || !dialog) return;
          this.openState = true;
          this.syncHdrDescription();
          this.syncDateExamples();
          this.syncControls(appStore.state.settings);
          dialog.showModal();
          this.refreshVisible();
          afterMotion(dialog, () => {
            if (this.openState) this.querySelector('.settings-nav-item[aria-selected="true"]')?.focus();
          });
        }
        close() {
          if (this.dialog?.open) this.dialog.close();
        }
        get dialog() {
          return this.querySelector("dialog.settings-window");
        }
        disconnectedCallback() {
          super.disconnectedCallback();
          this.stopWatchingDisplay?.();
          this.stopWatchingDisplay = null;
          document.removeEventListener("hdr-state", this.onHdrState);
          document.removeEventListener("paste", this.onPaste);
          this.narrow.removeEventListener("change", this.orient);
          this.releasePreview();
        }
        handleStoreChange(changes) {
          this.syncControls(appStore.state.settings);
          if (!changes || changes.includes("settings.appearance")) this.syncHdrDescription();
          if (!changes || changes.includes("settings.wallpaper")) this.mediaUsageKey = "";
          if (this.openState) this.refreshVisible();
        }
        render() {
          const settings = appStore.state.settings;
          this.innerHTML = `
            <dialog class="glass-panel settings-window" aria-label="\u8BBE\u7F6E" closedby="any">
                <aside class="settings-sidebar">
                    <div class="settings-title">
                        <button class="settings-close" type="button" aria-label="\u5173\u95ED\u8BBE\u7F6E" aria-keyshortcuts="Escape" title="\u5173\u95ED\uFF08Esc\uFF09">${ICONS.close}</button>
                    </div>
                    <label class="settings-search">
                        ${ICONS.search}
                        <input type="search" placeholder="\u641C\u7D22" aria-label="\u641C\u7D22\u8BBE\u7F6E" aria-controls="settings-content" autocomplete="off">
                    </label>
                    <div class="settings-nav" role="tablist" aria-orientation="vertical" aria-label="\u8BBE\u7F6E\u5206\u7C7B">
                        ${PANES.map(([pane2, label]) => `
                            <button class="settings-nav-item" type="button" role="tab" id="settings-tab-${pane2}" aria-controls="settings-pane-${pane2}" aria-selected="false" tabindex="-1" data-pane="${pane2}">
                                <span class="nav-tile" data-tile="${pane2}">${SETTINGS_GLYPHS[pane2]}</span><span>${label}</span>
                            </button>`).join("")}
                    </div>
                    <span class="settings-version">Infinity New Tab ${escapeHtml(chrome.runtime?.getManifest?.().version ?? "")}</span>
                </aside>
                <div class="settings-content" id="settings-content">
                    ${this.appearancePane(settings)}
                    ${this.widgetsPane(settings)}
                    ${this.wallpaperPane(settings)}
                    ${this.dataPane()}
                    <p class="settings-empty" role="status"></p>
                </div>
            </dialog>`;
          this.bindChrome();
          this.bindControls();
          this.syncControls(settings);
          this.selectPane(this.activePane);
        }
        appearancePane({ appearance }) {
          const now = /* @__PURE__ */ new Date();
          return pane("appearance", "\u5916\u89C2", `
            ${group("", `
                ${segmentRow("theme", "\u6587\u5B57\u989C\u8272", appearance.theme, [["auto", "\u81EA\u52A8"], ["dark", "\u6D45\u8272"], ["light", "\u6DF1\u8272"]], "\u81EA\u52A8\uFF1A\u6839\u636E\u58C1\u7EB8\u660E\u6697\u9009\u62E9")}
                ${segmentRow("glass", "\u73BB\u7483\u6750\u8D28", appearance.glass, [["clear", "\u6E05\u900F"], ["tinted", "\u7740\u8272"]])}
                ${toggleRow("hdrHighlights", "HDR \u9AD8\u5149", hdrDescription())}
                ${toggleRow("reduceTransparency", "\u964D\u4F4E\u900F\u660E\u5EA6", "\u73BB\u7483\u6539\u4E3A\u4E0D\u900F\u660E\u5E95\u8272\uFF0C\u6587\u5B57\u66F4\u6613\u8BFB")}
            `)}
            ${group("\u65F6\u95F4", `
                ${segmentRow("clockFormat", "\u65F6\u949F", appearance.clockFormat, [["24h", "24 \u5C0F\u65F6"], ["12h", "12 \u5C0F\u65F6"]])}
                ${segmentRow("dateFormat", "\u65E5\u671F", appearance.dateFormat, [["long", formatDate(now, "long")], ["short", formatDate(now, "short")]])}
            `)}
        `);
        }
        widgetsPane({ layout }) {
          return pane("widgets", "\u7EC4\u4EF6", `
            ${group("", `
                ${toggleRow("showClock", "\u65F6\u95F4\u4E0E\u65E5\u671F")}
                ${toggleRow("showSearch", "\u641C\u7D22\u680F", `\u5173\u95ED\u540E\u4ECD\u53EF\u7528 ${SHORTCUT_LABEL} \u547C\u51FA`)}
                ${toggleRow("showBookmarks", "\u4E66\u7B7E")}
                ${toggleRow("showStatus", "\u72B6\u6001\u80F6\u56CA", "\u64AD\u653E\u5A92\u4F53\u3001\u4E0B\u8F7D\u3001\u4F7F\u7528\u7535\u6C60\u6216\u5145\u7535\u672A\u6EE1\u65F6\u51FA\u73B0")}
            `)}
            ${group("\u4E66\u7B7E", `
                ${toggleRow("showRecent", "\u5E38\u8BBF\u95EE\u7F51\u7AD9", "\u6839\u636E Chrome \u8FD1\u671F\u5386\u53F2\u8BB0\u5F55\u4F30\u7B97\uFF0C\u6392\u5728\u4E66\u7B7E\u6700\u540E\uFF0C\u4E5F\u51FA\u73B0\u5728\u641C\u7D22\u4E2D")}
                ${toggleRow("openInNewTab", "\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00\u4E66\u7B7E")}
            `)}
            ${group("\u641C\u7D22", `
                ${segmentRow("searchEngine", "\u9ED8\u8BA4\u641C\u7D22\u5F15\u64CE", layout.searchEngine, Object.entries(ENGINES).map(([key, engine]) => [key, engine.label]))}
                ${toggleRow("saveSearches", "\u4FDD\u5B58\u6700\u8FD1\u641C\u7D22")}
            `)}
        `);
        }
        wallpaperPane({ wallpaper }) {
          return pane("wallpaper", "\u58C1\u7EB8", `
            <div class="settings-group wallpaper-card setting-row" data-search="\u58C1\u7EB8 \u89C6\u9891 \u56FE\u7247 \u7167\u7247 \u5728\u7EBF \u9009\u62E9 \u62D6\u653E \u7C98\u8D34 \u6062\u590D\u9ED8\u8BA4 \u53D6\u666F \u7F29\u653E \u91CD\u7F6E">
                <div class="wallpaper-preview" aria-hidden="true"><div class="wallpaper-preview-media"></div><span class="wallpaper-duration" hidden></span></div>
                <div class="wallpaper-info">
                    <strong class="wallpaper-name"></strong>
                    <span class="row-sub wallpaper-meta"></span>
                    <div class="wallpaper-actions">
                        <span class="file-pick upload-wallpaper"><button class="pill-button primary" type="button">\u9009\u62E9\u89C6\u9891\u6216\u56FE\u7247\u2026</button><input type="file" accept="image/*,video/*" hidden></span>
                        <button class="pill-button random-wallpaper" type="button">\u6362\u4E00\u4E2A\u5728\u7EBF\u58C1\u7EB8</button>
                        <button class="pill-button reset-wallpaper" type="button">\u6062\u590D\u9ED8\u8BA4</button>
                        <button class="pill-button reset-framing" type="button" hidden>\u91CD\u7F6E\u53D6\u666F</button>
                    </div>
                    <span class="row-sub wallpaper-hint">\u4E5F\u53EF\u4EE5\u628A\u7167\u7247\u6216\u89C6\u9891\u62D6\u5230\u8FD9\u91CC\uFF0C\u6216\u590D\u5236\u540E\u6309 ${PASTE_LABEL} \u7C98\u8D34</span>
                    <span class="row-sub framing-hint">\u5728\u4E3B\u5C4F\u7A7A\u767D\u5904\u53CC\u6307\u634F\u5408\u7F29\u653E\u3001\u53CC\u6307\u6ED1\u52A8\u6765\u8C03\u6574\u53D6\u666F\uFF0C\u53CC\u51FB\u7A7A\u767D\u5904\u590D\u539F</span>
                </div>
            </div>
            ${group("\u663E\u793A", `
                ${segmentRow("wallpaperKind", "\u7C7B\u578B", wallpaperKind(wallpaper), [["video", "\u89C6\u9891"], ["image", "\u56FE\u7247"], ["online", "\u5728\u7EBF"]], "\u9ED8\u8BA4\u662F\u5185\u7F6E\u7684\u52A8\u6001\u573A\u666F Twilight Bay", "actions")}
                ${rangeRow("blur", "\u6A21\u7CCA", wallpaper.blur, 0, 40, "px")}
                ${rangeRow("overlay", "\u6697\u5316", wallpaper.overlay, 0, 60, "%", "\u8BA9\u767D\u8272\u6587\u5B57\u5728\u4EAE\u58C1\u7EB8\u4E0A\u4E5F\u6E05\u695A")}
            `)}
            ${group("\u64AD\u653E", `
                ${toggleRow("idleHide", "\u9759\u6B62\u65F6\u9690\u85CF\u754C\u9762", "8 \u79D2\u65E0\u64CD\u4F5C\u540E\u53EA\u4FDD\u7559\u65F6\u95F4\uFF0C\u79FB\u52A8\u9F20\u6807\u5373\u6062\u590D")}
                ${toggleRow("pauseOnBattery", "\u4F7F\u7528\u7535\u6C60\u65F6\u6682\u505C\u52A8\u6001\u58C1\u7EB8")}
                ${toggleRow("pauseWhenHidden", "\u6807\u7B7E\u9875\u4E0D\u53EF\u89C1\u65F6\u6682\u505C")}
                ${toggleRow("sound", "\u64AD\u653E\u89C6\u9891\u58F0\u97F3")}
            `)}
        `);
        }
        dataPane() {
          return pane("data", "\u6570\u636E", `
            ${group("", `
                ${infoRow("Chrome \u540C\u6B65", '<span class="sync-summary"></span>', '<span class="row-value sync-usage"></span>')}
                ${infoRow("\u672C\u5730\u5A92\u4F53", "\u89C6\u9891\u4E0E\u56FE\u7247\u58C1\u7EB8\u4FDD\u5B58\u5728\u672C\u673A\uFF0C\u4E0D\u5360\u7528\u540C\u6B65\u7A7A\u95F4", '<span class="row-value media-usage"></span><button class="pill-button" type="button" data-recover="image" hidden>\u627E\u56DE\u56FE\u7247</button><button class="pill-button" type="button" data-recover="video" hidden>\u627E\u56DE\u89C6\u9891</button>')}
            `)}
            ${group("\u5907\u4EFD", `
                ${infoRow("\u5BFC\u51FA\u5907\u4EFD", "\u4E66\u7B7E\u3001\u8BBE\u7F6E\u548C\u672C\u5730\u58C1\u7EB8\uFF0C\u4E00\u4E2A JSON \u6587\u4EF6", '<button class="pill-button export-data" type="button">\u5BFC\u51FA\u2026</button>')}
                ${infoRow("\u4E0D\u542B\u58C1\u7EB8\u7684\u5907\u4EFD", "\u4EC5\u5BFC\u51FA\u4E66\u7B7E\u3001\u8BBE\u7F6E\u548C\u6700\u8FD1\u641C\u7D22\uFF0C\u6062\u590D\u65F6\u4FDD\u7559\u672C\u673A\u58C1\u7EB8", '<button class="pill-button export-small" type="button">\u4EC5\u5BFC\u51FA\u6570\u636E\u2026</button>')}
                ${infoRow("\u4ECE\u5907\u4EFD\u6062\u590D", "\u4F1A\u8986\u76D6\u5F53\u524D\u6570\u636E\uFF0C\u5EFA\u8BAE\u5148\u5BFC\u51FA\u4E00\u4EFD", '<span class="file-pick import-data"><button class="pill-button" type="button">\u5BFC\u5165\u2026</button><input type="file" accept="application/json,.json" hidden></span>')}
                ${toggleRow("backupReminder", "\u6BCF\u6708\u63D0\u9192\u6211\u5907\u4EFD")}
            `)}
            ${group("", `
                ${infoRow("\u6E05\u7A7A\u6240\u6709\u6570\u636E", "\u5220\u9664\u4E66\u7B7E\u3001\u8BBE\u7F6E\u4E0E\u672C\u5730\u58C1\u7EB8\uFF0C\u65E0\u6CD5\u64A4\u9500", '<button class="pill-button danger reset-data" type="button">\u6E05\u7A7A\u2026</button>')}
            `)}
        `);
        }
        bindChrome() {
          const dialog = this.dialog;
          dialog.addEventListener("close", () => {
            this.openState = false;
            this.clearSearch();
            this.releasePreview();
            ++this.dataToken;
            this.mediaUsageKey = "";
          });
          this.querySelector(".settings-close")?.addEventListener("click", () => this.close());
          const nav = this.querySelector(".settings-nav");
          nav.addEventListener("click", (event) => {
            const button = event.target.closest("[data-pane]");
            if (!button) return;
            this.clearSearch();
            this.selectPane(button.dataset.pane);
          });
          nav.addEventListener("keydown", (event) => {
            const index = PANES.findIndex(([pane2]) => pane2 === this.activePane);
            const [prev, nextKey] = this.narrow.matches ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
            const target = { [nextKey]: index + 1, [prev]: index - 1, Home: 0, End: PANES.length - 1 }[event.key];
            if (target === void 0) return;
            event.preventDefault();
            const next = PANES[(target + PANES.length) % PANES.length][0];
            this.clearSearch();
            this.selectPane(next);
            this.querySelector(`[data-pane="${next}"]`)?.focus();
          });
          const search = this.querySelector(".settings-search input");
          search.addEventListener("input", () => this.filter(search.value));
          dialog.addEventListener("keydown", (event) => {
            if (event.key !== "Escape" || !search.value) return;
            event.preventDefault();
            this.clearSearch();
            search.focus();
          });
        }
        bindControls() {
          this.querySelectorAll('[data-segment][data-kind="radio"]').forEach((groupElement) => {
            groupElement.addEventListener("change", (event) => {
              void this.applySegment(groupElement.dataset.segment ?? "", event.target.value);
            });
          });
          this.querySelectorAll('[data-segment][data-kind="actions"]').forEach((groupElement) => {
            const buttons = [...groupElement.querySelectorAll("[data-value]")];
            buttons.forEach((button) => button.addEventListener("click", () => {
              void this.applySegment(groupElement.dataset.segment ?? "", button.dataset.value ?? "");
            }));
            groupElement.addEventListener("keydown", (event) => {
              const current = buttons.indexOf(document.activeElement);
              const target = {
                ArrowRight: (current + 1) % buttons.length,
                ArrowLeft: (current - 1 + buttons.length) % buttons.length,
                Home: 0,
                End: buttons.length - 1
              }[event.key];
              if (target === void 0) return;
              event.preventDefault();
              const next = buttons[target];
              buttons.forEach((button) => {
                button.tabIndex = button === next ? 0 : -1;
              });
              next.focus();
            });
          });
          this.querySelectorAll("input[data-toggle]").forEach((input) => {
            input.addEventListener("change", () => void this.applyToggle(input.dataset.toggle ?? "", input.checked));
          });
          this.querySelectorAll('input[type="range"]').forEach((input) => {
            input.addEventListener("input", (event) => {
              const output = input.closest(".setting-row")?.querySelector("output");
              const text = `${input.value}${input.dataset.unit ?? ""}`;
              if (output) output.textContent = text;
              input.setAttribute("aria-valuetext", text);
              syncSlider(input);
              if (!event.isTrusted) return;
              const surface = document.querySelector("wallpaper-surface");
              if (input.name === "blur") surface?.previewBlur(Number(input.value));
              else surface?.previewOverlay(Number(input.value));
            });
            const endPreview = () => document.querySelector("wallpaper-surface")?.endPreview();
            input.addEventListener("pointerup", endPreview);
            input.addEventListener("blur", endPreview);
            input.addEventListener("change", () => {
              endPreview();
              void appStore.updateSettings("wallpaper", { [input.name]: Number(input.value) }).catch((error) => {
                this.syncControls(appStore.state.settings);
                document.querySelector("wallpaper-surface")?.restorePreview();
                notifyError(error);
              });
            });
          });
          const upload = this.querySelector(".upload-wallpaper input");
          upload.addEventListener("change", () => {
            const file = upload.files?.[0];
            upload.value = "";
            if (file) this.useWallpaperFile(file);
          });
          this.querySelectorAll(".file-pick").forEach((pick) => {
            const button = pick.querySelector("button");
            button?.addEventListener("click", () => {
              if (button.classList.contains("is-busy")) return;
              pick.querySelector('input[type="file"]')?.click();
            });
          });
          this.querySelector(".random-wallpaper")?.addEventListener("click", (event) => void this.withBusy(event.currentTarget, useOnlineWallpaper));
          const windowElement = this.querySelector(".settings-window");
          windowElement.addEventListener("dragover", this.onDragOver);
          windowElement.addEventListener("dragleave", this.onDragLeave);
          windowElement.addEventListener("drop", this.onDrop);
          this.querySelector(".reset-wallpaper")?.addEventListener("click", (event) => void this.withBusy(event.currentTarget, resetWallpaper));
          this.querySelector(".reset-framing")?.addEventListener("click", () => {
            document.querySelector("wallpaper-surface")?.resetFraming();
            this.querySelector(".upload-wallpaper button")?.focus();
          });
          this.querySelectorAll(".export-data, .export-small").forEach((button) => {
            button.addEventListener("click", () => void this.withBusy(button, () => backupService.createBackup(button.matches(".export-data"))));
          });
          this.querySelectorAll("[data-recover]").forEach((button) => {
            button.addEventListener("click", () => void this.withBusy(button, async () => {
              const kind = button.dataset.recover === "video" ? "video" : "image";
              const blob = await exclusive(() => mediaStore.get(kind));
              if (!blob) throw new Error("\u627E\u4E0D\u5230\u672C\u673A\u58C1\u7EB8\u6587\u4EF6");
              await useLocalWallpaper(new File([blob], kind === "video" ? "recovered.webm" : "recovered.png", { type: blob.type }));
            }));
          });
          this.querySelector(".import-data input")?.addEventListener("change", (event) => {
            const input = event.target;
            const file = input.files?.[0];
            input.value = "";
            const button = this.querySelector(".import-data button");
            if (file) void this.withBusy(button, () => this.importData(file));
          });
          this.querySelector(".reset-data")?.addEventListener("click", (event) => void this.withBusy(event.currentTarget, () => this.resetData()));
        }
        selectPane(target) {
          this.activePane = target;
          this.querySelectorAll(".settings-nav-item").forEach((button) => {
            const active = button.dataset.pane === target;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-selected", String(active));
            button.tabIndex = active ? 0 : -1;
          });
          this.querySelectorAll(".settings-pane").forEach((element) => {
            element.hidden = element.dataset.pane !== target;
          });
          const content = this.querySelector(".settings-content");
          if (content) content.scrollTop = 0;
          this.refreshVisible();
        }
        /** The example dates on the 日期 buttons follow the day the window is opened, not the day the tab was. */
        syncDateExamples() {
          const now = /* @__PURE__ */ new Date();
          ["long", "short"].forEach((format) => {
            const label = this.querySelector(`[data-segment="dateFormat"] [data-value="${format}"] span`);
            if (label) label.textContent = formatDate(now, format);
          });
        }
        /** Searching shows matching rows from every pane at once. */
        filter(value) {
          const query = value.trim().toLowerCase();
          if (!query) {
            this.querySelectorAll(".setting-row, .settings-group, .settings-heading").forEach((element) => {
              element.hidden = false;
            });
            this.querySelector(".settings-empty").textContent = "";
            this.selectPane(this.activePane);
            return;
          }
          this.querySelectorAll(".settings-nav-item").forEach((button) => {
            button.classList.remove("is-active");
            button.setAttribute("aria-selected", "false");
          });
          let total = 0;
          this.querySelectorAll(".settings-pane").forEach((paneElement) => {
            let paneMatches = 0;
            paneElement.querySelectorAll(".setting-row").forEach((row) => {
              const match = `${row.dataset.search ?? ""} ${row.textContent ?? ""}`.toLowerCase().includes(query);
              row.hidden = !match;
              if (match) paneMatches += 1;
            });
            paneElement.querySelectorAll(".settings-group").forEach((groupElement) => {
              const visible = groupElement.matches(".setting-row") ? !groupElement.hidden : Boolean(groupElement.querySelector(".setting-row:not([hidden])"));
              groupElement.hidden = !visible;
              const heading = groupElement.previousElementSibling;
              if (heading instanceof HTMLElement && heading.matches(".settings-heading")) heading.hidden = !visible;
            });
            paneElement.hidden = !paneMatches;
            total += paneMatches;
          });
          this.querySelector(".settings-empty").textContent = total ? "" : `\u6CA1\u6709\u627E\u5230\u201C${value.trim()}\u201D`;
          this.refreshVisible();
        }
        clearSearch() {
          const input = this.querySelector(".settings-search input");
          if (!input?.value) return;
          input.value = "";
          this.filter("");
        }
        /** The screen can change while the page is open (a window moved to another display). */
        syncHdrDescription() {
          const row = this.querySelector('input[data-toggle="hdrHighlights"]')?.closest(".setting-row");
          const sub = row?.querySelector(".row-sub");
          if (sub) sub.textContent = hdrDescription();
        }
        syncControls(settings) {
          const { appearance, layout, wallpaper } = settings;
          const segments = {
            theme: appearance.theme,
            glass: appearance.glass,
            clockFormat: appearance.clockFormat,
            dateFormat: appearance.dateFormat,
            searchEngine: layout.searchEngine,
            wallpaperKind: wallpaperKind(wallpaper)
          };
          this.querySelectorAll("[data-segment]").forEach((groupElement) => {
            const value = segments[groupElement.dataset.segment ?? ""];
            if (groupElement.dataset.kind === "radio") {
              groupElement.querySelectorAll('input[type="radio"]').forEach((input) => {
                input.checked = input.value === value;
              });
              return;
            }
            const buttons = [...groupElement.querySelectorAll("[data-value]")];
            const hasValue = buttons.some((button) => button.dataset.value === value);
            buttons.forEach((button, index) => {
              const current = button.dataset.value === value;
              button.classList.toggle("is-active", current);
              if (!groupElement.contains(document.activeElement)) button.tabIndex = current || !hasValue && index === 0 ? 0 : -1;
            });
          });
          const toggles = {
            hdrHighlights: appearance.hdrHighlights,
            reduceTransparency: appearance.reduceTransparency,
            showClock: layout.showClock,
            showSearch: layout.showSearch,
            showBookmarks: layout.showBookmarks,
            showStatus: layout.showStatus,
            showRecent: layout.showRecent,
            openInNewTab: layout.openInNewTab,
            saveSearches: layout.saveSearches,
            backupReminder: layout.backupReminder,
            idleHide: wallpaper.idleHide,
            pauseOnBattery: wallpaper.pauseOnBattery,
            pauseWhenHidden: wallpaper.pauseWhenHidden,
            sound: wallpaper.sound
          };
          this.querySelectorAll("input[data-toggle]").forEach((input) => {
            input.checked = toggles[input.dataset.toggle ?? ""] ?? input.checked;
          });
          const ranges = { blur: wallpaper.blur, overlay: wallpaper.overlay };
          this.querySelectorAll('input[type="range"]').forEach((input) => {
            const value = ranges[input.name];
            syncSlider(input);
            if (!Number.isFinite(value) || Number(input.value) === value) return;
            input.value = String(value);
            input.dispatchEvent(new Event("input", { bubbles: false }));
          });
          const reset = this.querySelector(".reset-wallpaper");
          if (reset) reset.hidden = wallpaper.type === "gradient";
          const resetFraming = this.querySelector(".reset-framing");
          if (resetFraming) resetFraming.hidden = isDefault(wallpaper.framing);
          const wallpaperName = this.querySelector(".wallpaper-name");
          if (wallpaperName) wallpaperName.textContent = wallpaperLabel(wallpaper);
        }
        async withBusy(control, task) {
          if (control.classList.contains("is-busy")) return;
          control.classList.add("is-busy");
          control.setAttribute("aria-busy", "true");
          control.setAttribute("aria-disabled", "true");
          try {
            await task();
          } catch (error) {
            notifyError(error);
          } finally {
            control.classList.remove("is-busy");
            control.removeAttribute("aria-busy");
            control.removeAttribute("aria-disabled");
          }
        }
        async applySegment(name, value) {
          try {
            if (name === "theme") await appStore.updateSettings("appearance", { theme: value });
            else if (name === "glass") await appStore.updateSettings("appearance", { glass: value });
            else if (name === "clockFormat") await appStore.updateSettings("appearance", { clockFormat: value });
            else if (name === "dateFormat") await appStore.updateSettings("appearance", { dateFormat: value });
            else if (name === "searchEngine") await appStore.updateSettings("layout", { searchEngine: value });
            else if (name === "wallpaperKind") this.pickWallpaper(value);
          } catch (error) {
            this.syncControls(appStore.state.settings);
            notifyError(error);
          }
        }
        /** True while the wallpaper card is on screen (its pane, or a settings search that shows it). */
        get wallpaperCardVisible() {
          const card = this.querySelector(".wallpaper-card");
          return this.openState && Boolean(card?.getClientRects().length);
        }
        useWallpaperFile(file) {
          void this.withBusy(this.querySelector(".upload-wallpaper button"), () => useLocalWallpaper(file));
        }
        /**
         * Files dropped anywhere on the settings window are caught so Chrome does not
         * navigate away to them; only the wallpaper pane takes the drop.
         */
        onDragOver = (event) => {
          if (!event.dataTransfer?.types.includes("Files")) return;
          event.preventDefault();
          const accepts = this.wallpaperCardVisible && Boolean(event.target.closest('.settings-pane[data-pane="wallpaper"]'));
          event.dataTransfer.dropEffect = accepts ? "copy" : "none";
          this.querySelector(".wallpaper-card")?.classList.toggle("is-drop-target", accepts);
        };
        onDragLeave = (event) => {
          const windowElement = this.querySelector(".settings-window");
          if (windowElement?.contains(event.relatedTarget)) return;
          this.querySelector(".wallpaper-card")?.classList.remove("is-drop-target");
        };
        onDrop = (event) => {
          if (!event.dataTransfer?.types.includes("Files")) return;
          event.preventDefault();
          const card = this.querySelector(".wallpaper-card");
          const accepts = card?.classList.contains("is-drop-target");
          card?.classList.remove("is-drop-target");
          if (!accepts) return;
          const files = [...event.dataTransfer.files];
          const file = files.find((item) => mediaKindOf(item)) ?? files[0];
          if (file) this.useWallpaperFile(file);
        };
        /** A picture copied in Photos (⌘C) and pasted while the wallpaper card is on screen becomes the wallpaper. */
        onPaste = (event) => {
          if (!this.wallpaperCardVisible) return;
          const file = [...event.clipboardData?.files ?? []].find((item) => mediaKindOf(item));
          if (!file) return;
          event.preventDefault();
          this.useWallpaperFile(file);
        };
        /** The type control is a shortcut: video and image open the file picker, online fetches a new picture. */
        pickWallpaper(kind) {
          if (kind === "online") {
            void this.withBusy(this.querySelector(".random-wallpaper"), useOnlineWallpaper);
            return;
          }
          if (this.querySelector(".upload-wallpaper button")?.classList.contains("is-busy")) return;
          const input = this.querySelector(".upload-wallpaper input");
          input.accept = kind === "video" ? "video/*" : "image/*";
          input.click();
          input.accept = "image/*,video/*";
        }
        async applyToggle(name, checked) {
          try {
            if (name === "hdrHighlights" || name === "reduceTransparency") await appStore.updateSettings("appearance", { [name]: checked });
            else if (["idleHide", "pauseOnBattery", "pauseWhenHidden", "sound"].includes(name)) await appStore.updateSettings("wallpaper", { [name]: checked });
            else await appStore.updateSettings("layout", { [name]: checked });
          } catch (error) {
            this.syncControls(appStore.state.settings);
            notifyError(error);
          }
        }
        refreshVisible() {
          if (this.wallpaperCardVisible) void this.refreshPreview();
          else this.releasePreview();
          if (this.openState && this.querySelector('.settings-pane[data-pane="data"]:not([hidden])')) void this.refreshData();
          else {
            ++this.dataToken;
            this.mediaUsageKey = "";
          }
        }
        releasePreview() {
          ++this.previewToken;
          const host = this.querySelector(".wallpaper-preview-media");
          if (host) {
            const video = host.querySelector("video");
            if (video) {
              video.pause();
              video.removeAttribute("src");
              video.load();
            }
            host.replaceChildren();
            host.style.backgroundImage = "";
            delete host.dataset.key;
          }
          if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
          this.previewUrl = "";
        }
        /** Mirrors the live wallpaper into the preview card without re-downloading anything. */
        async refreshPreview() {
          const host = this.querySelector(".wallpaper-preview-media");
          if (!host || !this.openState) return;
          const wallpaper = appStore.state.settings.wallpaper;
          const { type, value } = wallpaper;
          const key = `${type}:${value}`;
          if (host.dataset.key === key) return;
          this.releasePreview();
          host.dataset.key = key;
          const token = this.previewToken;
          let blob = null;
          try {
            if (type === "local" || type === "video") blob = await exclusive(() => mediaStore.get(type === "video" ? "video" : "image"));
          } catch {
          }
          if (token !== this.previewToken) return;
          this.previewUrl = blob ? URL.createObjectURL(blob) : "";
          if (!blob && type !== "gradient") delete host.dataset.key;
          host.classList.toggle("is-scene", type === "gradient");
          const name = this.querySelector(".wallpaper-name");
          const meta = this.querySelector(".wallpaper-meta");
          const duration = this.querySelector(".wallpaper-duration");
          duration.hidden = true;
          name.textContent = wallpaperLabel(wallpaper);
          const size = blob ? ` \xB7 ${formatBytes(blob.size)}` : "";
          meta.textContent = type === "gradient" ? "\u5185\u7F6E\u52A8\u6001\u573A\u666F \xB7 \u4E0D\u5360\u7528\u4EFB\u4F55\u5B58\u50A8" : !blob ? "\u65E0\u6CD5\u8BFB\u53D6\u672C\u673A\u58C1\u7EB8" : `${type === "video" ? "\u89C6\u9891" : "\u56FE\u7247"}${size} \xB7 \u5DF2\u4FDD\u5B58\u5230\u672C\u673A`;
          if (type === "video" && this.previewUrl) {
            const video = document.createElement("video");
            Object.assign(video, { src: this.previewUrl, muted: true, preload: "metadata", playsInline: true });
            video.addEventListener("loadedmetadata", () => {
              if (token !== this.previewToken) return;
              meta.textContent = `\u89C6\u9891 \xB7 ${video.videoWidth}\xD7${video.videoHeight}${size} \xB7 \u5DF2\u4FDD\u5B58\u5230\u672C\u673A`;
              duration.textContent = `${formatDuration(video.duration)} \u5FAA\u73AF`;
              duration.hidden = !Number.isFinite(video.duration);
            }, { once: true });
            host.append(video);
          } else if (type === "local" && this.previewUrl) {
            host.style.backgroundImage = `url("${this.previewUrl}")`;
            const image = new Image();
            image.onload = () => {
              if (token === this.previewToken) meta.textContent = `${wallpaperLabel(wallpaper)} \xB7 ${image.naturalWidth}\xD7${image.naturalHeight}${size} \xB7 \u5DF2\u4FDD\u5B58\u5230\u672C\u673A`;
            };
            image.src = this.previewUrl;
          }
        }
        async refreshData() {
          const token = ++this.dataToken;
          const { bookmarks, folders } = appStore.state;
          const summary = this.querySelector(".sync-summary");
          if (summary) summary.textContent = `${bookmarks.length} \u4E2A\u4E66\u7B7E \xB7 ${folders.length - 1} \u4E2A\u6587\u4EF6\u5939`;
          const { type, value } = appStore.state.settings.wallpaper;
          const mediaKey = type + ":" + value;
          const needMedia = this.mediaUsageKey !== mediaKey && Boolean(this.querySelector(".media-usage")?.getClientRects().length);
          const [bytes, media] = await Promise.all([
            storageBytesInUse(),
            needMedia ? exclusive(() => mediaStore.snapshot()).catch(() => null) : null
          ]);
          if (token !== this.dataToken) return;
          const usage = this.querySelector(".sync-usage");
          if (usage) usage.textContent = bytes === null ? "\u7528\u91CF\u672A\u77E5" : `\u5DF2\u7528 ${formatBytes(bytes)} / 100 KB`;
          if (!needMedia) return;
          if (media) this.mediaUsageKey = mediaKey;
          const mediaUsage = this.querySelector(".media-usage");
          if (mediaUsage) {
            const total = (media?.image?.size ?? 0) + (media?.video?.size ?? 0);
            this.querySelectorAll("[data-recover]").forEach((button) => {
              button.hidden = appStore.state.settings.wallpaper.type !== "gradient" || !media?.[button.dataset.recover];
            });
            const estimate = this.querySelector(".export-data")?.closest(".setting-row")?.querySelector(".row-sub");
            if (estimate) estimate.textContent = total ? `\u542B\u58C1\u7EB8\u7EA6 ${formatBytes(Math.ceil(total / 3) * 4 + (bytes ?? 0))}\uFF0C\u5927\u6587\u4EF6\u5EFA\u8BAE\u4EC5\u5BFC\u51FA\u6570\u636E` : "\u4E66\u7B7E\u3001\u8BBE\u7F6E\u548C\u672C\u5730\u58C1\u7EB8\uFF0C\u4E00\u4E2A JSON \u6587\u4EF6";
            mediaUsage.textContent = !media ? "\u7528\u91CF\u672A\u77E5" : total ? formatBytes(total) : "\u65E0";
          }
        }
        async importData(file) {
          if (file.size > 64 * 1024 * 1024 && !await confirmAction({
            title: "\u8BFB\u53D6\u5927\u578B\u5907\u4EFD\uFF1F",
            body: `\u6587\u4EF6\u5927\u5C0F\u4E3A ${formatBytes(file.size)}\uFF0C\u89E3\u6790\u9700\u8981\u989D\u5916\u5185\u5B58\u3002`,
            confirmText: "\u7EE7\u7EED"
          })) return;
          const { state, media, dropped } = await backupService.prepare(await backupService.read(file));
          const confirmed = await confirmAction({
            title: "\u4ECE\u5907\u4EFD\u6062\u590D\uFF1F",
            body: `\u5F53\u524D ${appStore.state.bookmarks.length} \u4E2A\u4E66\u7B7E\u5C06\u66FF\u6362\u4E3A ${state.bookmarks.length} \u4E2A\u3002${dropped ? "\u5DF2\u8FC7\u6EE4 " + dropped + " \u6761\u65E0\u6548\u6216\u91CD\u590D\u8BB0\u5F55\u3002" : ""}\u6587\u4EF6\u5939\u3001\u8BBE\u7F6E\u548C\u6700\u8FD1\u641C\u7D22\u4E5F\u4F1A\u66FF\u6362\u5E76\u540C\u6B65\u3002${media ? "\u672C\u673A\u58C1\u7EB8\u4F1A\u88AB\u66FF\u6362\u3002" : "\u4FDD\u7559\u672C\u673A\u58C1\u7EB8\u3002"}\u5EFA\u8BAE\u5148\u5BFC\u51FA\u5F53\u524D\u6570\u636E\u3002`,
            confirmText: "\u6062\u590D",
            danger: true
          });
          if (!confirmed) return;
          await appStore.replaceImportedData(state, media);
          this.mediaUsageKey = "";
          if (this.openState) this.refreshVisible();
          notify("\u5DF2\u4ECE\u5907\u4EFD\u6062\u590D", "success");
        }
        async resetData() {
          const confirmed = await confirmAction({
            title: "\u6E05\u7A7A\u6240\u6709\u6570\u636E\uFF1F",
            body: `\u5C06\u5220\u9664 ${appStore.state.bookmarks.length} \u4E2A\u4E66\u7B7E\u3001\u5168\u90E8\u6587\u4EF6\u5939\u3001\u8BBE\u7F6E\u548C\u672C\u5730\u58C1\u7EB8\uFF0C\u4E14\u65E0\u6CD5\u64A4\u9500\u3002\u4E66\u7B7E\u4E0E\u8BBE\u7F6E\u4E5F\u4F1A\u4ECE\u767B\u5F55\u540C\u4E00 Chrome \u8D26\u53F7\u7684\u5176\u4ED6\u8BBE\u5907\u4E0A\u6E05\u9664\u3002`,
            confirmText: "\u6E05\u7A7A",
            danger: true
          });
          if (!confirmed) return;
          await appStore.reset();
          this.mediaUsageKey = "";
          if (this.openState) this.refreshVisible();
          notify("\u5DF2\u6E05\u7A7A\u6240\u6709\u6570\u636E", "success");
        }
      };
    }
  });

  // src/components/status-strip.ts
  async function readBattery() {
    try {
      const battery = await navigator.getBattery?.();
      if (!battery || !Number.isFinite(battery.level)) return null;
      if (battery.charging && battery.level >= 1) return null;
      return { level: battery.level, charging: battery.charging };
    } catch {
      return null;
    }
  }
  async function showTab(media) {
    await chrome.tabs.update(media.id, { active: true });
    await chrome.windows?.update?.(media.windowId, { focused: true });
  }
  async function settle(read, fallback) {
    try {
      return await read() ?? fallback;
    } catch {
      return fallback;
    }
  }
  var StatusStrip;
  var init_status_strip = __esm({
    "src/components/status-strip.ts"() {
      "use strict";
      init_store();
      init_utils();
      init_base();
      init_icons();
      init_site_icon();
      init_ui_layer();
      StatusStrip = class extends StoreElement {
        observedChanges = ["settings.layout"];
        status = { media: null, downloads: [], battery: null };
        refreshTimer = 0;
        refreshToken = 0;
        battery = null;
        showStatus = false;
        connectedCallback() {
          super.connectedCallback();
          void this.refresh();
          document.addEventListener("visibilitychange", this.onVisibility);
          chrome.tabs?.onUpdated?.addListener(this.onTabUpdated);
          chrome.tabs?.onRemoved?.addListener(this.scheduleRefresh);
          chrome.downloads?.onCreated?.addListener(this.scheduleRefresh);
          chrome.downloads?.onChanged?.addListener(this.scheduleRefresh);
          void navigator.getBattery?.().then((battery) => {
            if (!this.isConnected) return;
            this.battery = battery;
            this.battery.addEventListener?.("levelchange", this.scheduleRefresh);
            this.battery.addEventListener?.("chargingchange", this.scheduleRefresh);
          }).catch(() => void 0);
        }
        disconnectedCallback() {
          super.disconnectedCallback();
          window.clearTimeout(this.refreshTimer);
          document.removeEventListener("visibilitychange", this.onVisibility);
          chrome.tabs?.onUpdated?.removeListener(this.onTabUpdated);
          chrome.tabs?.onRemoved?.removeListener(this.scheduleRefresh);
          chrome.downloads?.onCreated?.removeListener(this.scheduleRefresh);
          chrome.downloads?.onChanged?.removeListener(this.scheduleRefresh);
          this.battery?.removeEventListener?.("levelchange", this.scheduleRefresh);
          this.battery?.removeEventListener?.("chargingchange", this.scheduleRefresh);
          this.battery = null;
        }
        onVisibility = () => {
          if (document.visibilityState === "visible") void this.refresh();
        };
        /** Only sound starting or stopping, muting, or the playing tab's title/URL matter; page loads elsewhere do not. */
        onTabUpdated = (tabId, change) => {
          if ("audible" in change || "mutedInfo" in change || ("title" in change || "url" in change) && tabId === this.status.media?.id) this.scheduleRefresh();
        };
        /** Bursts of events (a download starting fires several) collapse into one read. */
        scheduleRefresh = () => {
          window.clearTimeout(this.refreshTimer);
          this.refreshTimer = window.setTimeout(() => void this.refresh(), 150);
        };
        handleStoreChange() {
          if (this.showStatus === appStore.state.settings.layout.showStatus) return;
          this.render();
          void this.refresh();
        }
        render() {
          this.showStatus = appStore.state.settings.layout.showStatus;
          const focused = this.contains(document.activeElement) ? ["media-open", "media-mute", "download-capsule"].find((name) => document.activeElement?.classList.contains(name)) : void 0;
          this.hidden = !this.showStatus;
          const { media, downloads, battery } = this.status;
          const muteLabel = media?.muted ? "\u53D6\u6D88\u9759\u97F3" : "\u9759\u97F3";
          this.innerHTML = [
            media ? `
                <div class="glass glass-dark capsule media-capsule" data-glass>
                    <button class="media-open" type="button" title="\u5207\u6362\u5230\u6B63\u5728\u64AD\u653E\u7684\u6807\u7B7E\u9875">
                        <img class="media-art" src="${escapeHtml(media.icon)}" alt="" draggable="false">
                        <span class="capsule-text">
                            <strong>${escapeHtml(truncate(media.title, 28))}</strong>
                            <small>${escapeHtml(media.host)} \u6807\u7B7E\u9875${media.muted ? "\u5DF2\u9759\u97F3" : "\u6B63\u5728\u64AD\u653E"}</small>
                        </span>
                        ${media.muted ? "" : '<span class="equalizer" aria-hidden="true"><span></span><span></span><span></span><span></span></span>'}
                    </button>
                    <button class="media-mute" type="button" aria-label="${muteLabel}" title="${muteLabel}">${media.muted ? ICONS.muted : ICONS.speaker}</button>
                </div>` : "",
            downloads.length ? `<button class="glass glass-dark capsule download-capsule" type="button" data-glass title="\u5728\u6587\u4EF6\u5939\u4E2D\u663E\u793A">${ICONS.download}<span>${downloads.length} \u9879\u4E0B\u8F7D\u4E2D</span></button>` : "",
            battery ? `<span data-glass class="glass glass-dark capsule battery-capsule ${battery.level <= 0.2 && !battery.charging ? "is-low" : ""}" title="${battery.charging ? "\u6B63\u5728\u5145\u7535" : "\u6B63\u5728\u4F7F\u7528\u7535\u6C60"}">${battery.charging ? ICONS.bolt : ICONS.battery}<span class="visually-hidden">${battery.charging ? "\u6B63\u5728\u5145\u7535\uFF0C\u7535\u91CF" : "\u6B63\u5728\u4F7F\u7528\u7535\u6C60\uFF0C\u7535\u91CF"}</span><span>${Math.round(battery.level * 100)}%</span></span>` : ""
          ].join("");
          if (focused) this.querySelector(`.${focused}`)?.focus();
          this.querySelector(".media-art")?.addEventListener("error", (event) => {
            const image = event.currentTarget;
            if (image.src !== DEFAULT_ICON) image.src = DEFAULT_ICON;
          });
          this.querySelector(".media-open")?.addEventListener("click", () => {
            if (media) void showTab(media).catch(notifyError);
          });
          this.querySelector(".media-mute")?.addEventListener("click", () => {
            if (media) void this.toggleMute(media);
          });
          this.querySelector(".download-capsule")?.addEventListener("click", () => {
            if (downloads[0] === void 0) return;
            try {
              chrome.downloads.show(downloads[0]);
            } catch (error) {
              notifyError(error);
            }
          });
        }
        async toggleMute(media) {
          try {
            await chrome.tabs.update(media.id, { muted: !media.muted });
          } catch (error) {
            notifyError(error);
          }
          await this.refresh();
        }
        async refresh() {
          if (document.visibilityState === "hidden" || this.hidden) return;
          const token = ++this.refreshToken;
          const [tabs, downloads, battery] = await Promise.all([
            settle(() => chrome.tabs.query({ audible: true }), []),
            settle(() => chrome.downloads.search({ state: "in_progress" }), []),
            readBattery()
          ]);
          const tab = tabs[0];
          const next = {
            media: tab ? {
              id: tab.id,
              windowId: tab.windowId,
              title: tab.title || "\u6B63\u5728\u64AD\u653E",
              host: hostOf(tab.url ?? "") || "\u5176\u4ED6",
              icon: tab.url ? faviconUrl(tab.url, 64) : DEFAULT_ICON,
              muted: Boolean(tab.mutedInfo?.muted)
            } : null,
            downloads: downloads.map((item) => item.id),
            battery
          };
          if (token !== this.refreshToken || JSON.stringify(next) === JSON.stringify(this.status)) return;
          this.status = next;
          this.render();
        }
      };
    }
  });

  // src/components/wallpaper-badge.ts
  var WallpaperBadge;
  var init_wallpaper_badge = __esm({
    "src/components/wallpaper-badge.ts"() {
      "use strict";
      init_icons();
      WallpaperBadge = class extends HTMLElement {
        connectedCallback() {
          document.addEventListener("wallpaper-state", this.onState);
          this.addEventListener("click", this.onClick);
          const surface = document.querySelector("wallpaper-surface");
          if (surface?.state) this.update(surface.state);
        }
        disconnectedCallback() {
          document.removeEventListener("wallpaper-state", this.onState);
          this.removeEventListener("click", this.onClick);
        }
        onState = (event) => this.update(event.detail);
        onClick = (event) => {
          if (!event.target.closest(".wallpaper-pause")) return;
          document.querySelector("wallpaper-surface")?.togglePaused();
        };
        /** Updates in place so a keyboard user keeps focus on the pause button. */
        update({ animated, paused, reason }) {
          if (!this.querySelector(".wallpaper-pause")) {
            this.innerHTML = '<button class="glass round-button wallpaper-pause" type="button" data-glass></button>';
          }
          const button = this.querySelector(".wallpaper-pause");
          this.hidden = !animated;
          button.setAttribute("aria-label", "\u6682\u505C\u52A8\u6001\u58C1\u7EB8");
          button.disabled = Boolean(reason);
          button.title = reason || (paused ? "\u64AD\u653E\u52A8\u6001\u58C1\u7EB8" : "\u6682\u505C\u52A8\u6001\u58C1\u7EB8");
          if (reason) button.setAttribute("aria-description", reason);
          else button.removeAttribute("aria-description");
          if (button.getAttribute("aria-pressed") === String(paused)) return;
          button.setAttribute("aria-pressed", String(paused));
          button.innerHTML = paused ? ICONS.play : ICONS.pause;
        }
      };
    }
  });

  // src/components/wallpaper-surface.ts
  function clearUnmuteWait() {
    unmuteTarget = null;
    if (!unmuteListener) return;
    window.removeEventListener("pointerdown", unmuteListener, true);
    window.removeEventListener("keydown", unmuteListener, true);
    unmuteListener = null;
  }
  function applySound(video, sound) {
    if (!sound) {
      video.muted = true;
      clearUnmuteWait();
      return;
    }
    if (navigator.userActivation?.hasBeenActive) {
      video.muted = false;
      clearUnmuteWait();
      return;
    }
    unmuteTarget = video;
    if (unmuteListener) return;
    unmuteListener = () => {
      const target = unmuteTarget;
      clearUnmuteWait();
      if (target?.isConnected && appStore.state.settings.wallpaper.sound) target.muted = false;
    };
    window.addEventListener("pointerdown", unmuteListener, true);
    window.addEventListener("keydown", unmuteListener, true);
  }
  var SCENE_SIZE, BLEED, LIGHT_BACKDROP_BELOW, WallpaperSurface, unmuteTarget, unmuteListener, SCENE;
  var init_wallpaper_surface = __esm({
    "src/components/wallpaper-surface.ts"() {
      "use strict";
      init_coordinator();
      init_media_store();
      init_store();
      init_wallpaper_service();
      init_base();
      init_ui_layer();
      init_wallpaper_framing();
      SCENE_SIZE = { width: 1440, height: 900 };
      BLEED = 10;
      LIGHT_BACKDROP_BELOW = 0.75;
      WallpaperSurface = class extends StoreElement {
        observedChanges = ["settings.wallpaper"];
        objectUrl = "";
        renderToken = 0;
        appliedMediaKey = "";
        pendingMediaKey = "";
        /** Media that failed to load is not retried (nor reported again) until the wallpaper itself changes. */
        failedMediaKey = "";
        userPaused = false;
        battery = null;
        framer = new WallpaperFramer(this, {
          save: (framing) => {
            if (sameFraming(framing, appStore.state.settings.wallpaper.framing)) return;
            void appStore.updateSettings("wallpaper", { framing }).catch((error) => {
              this.restorePreview();
              notifyError(error);
            });
          },
          coverage: (share) => {
            this.coverage = share;
            this.reportTone();
          }
        });
        /** The window size, picture size and blur the media layer was last laid out for. */
        layoutKey = "";
        pictureTone = null;
        coverage = 1;
        /** The picture's own size; the media layer keeps its proportions so nothing inside it is cropped. */
        naturalSize = SCENE_SIZE;
        connectedCallback() {
          super.connectedCallback();
          this.framer.connect();
          window.addEventListener("resize", this.onResize);
          document.addEventListener("visibilitychange", this.syncPlayback);
          void navigator.getBattery?.().then((battery) => {
            if (!this.isConnected) return;
            this.battery = battery;
            this.battery.addEventListener?.("chargingchange", this.syncPlayback);
            this.syncPlayback();
          }).catch(() => void 0);
        }
        disconnectedCallback() {
          super.disconnectedCallback();
          this.framer.disconnect();
          window.removeEventListener("resize", this.onResize);
          document.removeEventListener("visibilitychange", this.syncPlayback);
          this.battery?.removeEventListener?.("chargingchange", this.syncPlayback);
          ++this.renderToken;
          this.appliedMediaKey = this.pendingMediaKey = this.failedMediaKey = "";
          clearUnmuteWait();
          this.querySelectorAll("video").forEach((video) => this.disposeVideo(video));
          this.releaseObjectUrl();
        }
        get state() {
          const { type, pauseOnBattery, pauseWhenHidden } = appStore.state.settings.wallpaper;
          const reason = pauseOnBattery && this.battery && !this.battery.charging ? "\u4F7F\u7528\u7535\u6C60\u65F6\u5DF2\u6682\u505C" : pauseWhenHidden && document.hidden ? "\u6807\u7B7E\u9875\u4E0D\u53EF\u89C1\u65F6\u5DF2\u6682\u505C" : "";
          const animated = this.appliedMediaKey ? !this.appliedMediaKey.startsWith("local:") : type !== "local";
          return { animated, paused: Boolean(reason) || this.userPaused, reason };
        }
        togglePaused() {
          if (this.state.reason) return;
          this.userPaused = !this.userPaused;
          this.syncPlayback();
        }
        restorePreview() {
          this.endPreview();
          this.render();
        }
        render() {
          const wallpaper = appStore.state.settings.wallpaper;
          if (!this.querySelector(".wallpaper-media")) {
            this.innerHTML = '<div class="wallpaper-media"></div>';
          }
          this.style.setProperty("--wallpaper-blur", `${wallpaper.blur}px`);
          this.style.setProperty("--wallpaper-overlay", String(wallpaper.overlay / 100));
          if (this.layoutMedia() || !this.framer.busy && !sameFraming(this.framer.framing, wallpaper.framing)) {
            this.framer.show(wallpaper.framing);
          }
          this.syncPlayback();
          const mediaKey = `${wallpaper.type}:${wallpaper.value}`;
          if (mediaKey === this.pendingMediaKey) return;
          ++this.renderToken;
          this.pendingMediaKey = "";
          if (mediaKey === this.failedMediaKey) return;
          this.failedMediaKey = "";
          if (mediaKey === this.appliedMediaKey) return;
          this.pendingMediaKey = mediaKey;
          void this.applyMedia(this.renderToken, mediaKey);
        }
        /**
         * Sizes the media layer to the picture's own proportions, just large enough
         * to cover the window (and the blur margin), centred. What falls outside the
         * window is cropped by the surface, not by the layer, so zooming out can
         * bring it back.
         */
        layoutMedia(blur = appStore.state.settings.wallpaper.blur) {
          const media = this.querySelector(".wallpaper-media");
          if (!media) return false;
          const bleed = blur + BLEED;
          const { width, height } = this.naturalSize;
          const key = `${innerWidth}x${innerHeight}|${width}x${height}|${bleed}`;
          if (key === this.layoutKey) return false;
          this.layoutKey = key;
          const cover = Math.max((innerWidth + bleed * 2) / width, (innerHeight + bleed * 2) / height);
          const w = width * cover;
          const h = height * cover;
          media.style.inset = `${(innerHeight - h) / 2}px auto auto ${(innerWidth - w) / 2}px`;
          media.style.width = `${w}px`;
          media.style.height = `${h}px`;
          this.dataset.bleed = String(bleed);
          return true;
        }
        /**
         * Shows a blur the settings slider is still being dragged through. The margin
         * past the window grows with it, so a blurred edge never shows the pale
         * backdrop, and releasing the slider lands without the picture jumping.
         */
        previewBlur(blur) {
          this.style.setProperty("--wallpaper-blur", `${blur}px`);
          if (this.layoutMedia(blur) && !this.framer.busy) this.framer.show(appStore.state.settings.wallpaper.framing);
        }
        /** Darkens live while the slider moves, following it without the usual easing. */
        previewOverlay(overlay) {
          this.classList.add("is-adjusting");
          this.style.setProperty("--wallpaper-overlay", String(overlay / 100));
        }
        /** Springs the picture back to the default framing; the settled framing is saved as usual. */
        resetFraming() {
          this.framer.reset();
        }
        /** The slider was released: the eased dimming change comes back. */
        endPreview() {
          this.classList.remove("is-adjusting");
        }
        /** The saved framing is window-independent, so a resized window shows the same part of the picture. */
        onResize = () => {
          this.layoutMedia();
          this.framer.show(appStore.state.settings.wallpaper.framing);
        };
        setPicture(size, backdrop) {
          if (size.width > 0 && size.height > 0) this.naturalSize = size;
          this.style.setProperty("--wallpaper-backdrop", backdrop);
          this.layoutMedia();
          this.framer.show(appStore.state.settings.wallpaper.framing);
        }
        syncPlayback = () => {
          const { paused } = this.state;
          this.classList.toggle("is-paused", paused);
          this.reportState();
          const video = this.querySelector(".wallpaper-media video:not([data-loading])");
          if (!video) return;
          applySound(video, appStore.state.settings.wallpaper.sound);
          if (paused) video.pause();
          else if (video.paused) void video.play().catch((error) => {
            if (!this.contains(video) || this.state.paused || error?.name === "AbortError") return;
            this.userPaused = true;
            this.syncPlayback();
            this.reportError(error);
          });
        };
        async applyMedia(token, mediaKey) {
          const wallpaper = appStore.state.settings.wallpaper;
          const host = this.querySelector(".wallpaper-media");
          if (!host) return;
          let candidateUrl = "";
          let candidateVideo = null;
          try {
            if (wallpaper.type === "video") {
              const blob = await exclusive(() => mediaStore.get("video"));
              if (token !== this.renderToken) return;
              if (!blob) throw new Error("\u627E\u4E0D\u5230\u5DF2\u4FDD\u5B58\u7684\u89C6\u9891\u80CC\u666F");
              candidateUrl = URL.createObjectURL(blob);
              candidateVideo = document.createElement("video");
              candidateVideo.src = candidateUrl;
              candidateVideo.autoplay = true;
              candidateVideo.loop = true;
              candidateVideo.muted = true;
              candidateVideo.defaultMuted = true;
              candidateVideo.playsInline = true;
              candidateVideo.dataset.loading = "";
              candidateVideo.style.visibility = "hidden";
              host.appendChild(candidateVideo);
              await candidateVideo.play();
              if (token !== this.renderToken) return;
              delete candidateVideo.dataset.loading;
              candidateVideo.style.removeProperty("visibility");
              const video = candidateVideo;
              const pixels = samplePixels(video);
              this.pictureTone = toneOf(pixels);
              this.commitMedia(host, candidateVideo, candidateUrl, "");
              this.setPicture({ width: video.videoWidth, height: video.videoHeight }, backdropOf(pixels));
              candidateUrl = "";
              candidateVideo = null;
            } else if (wallpaper.type === "local") {
              const blob = await exclusive(() => mediaStore.get("image"));
              if (token !== this.renderToken) return;
              if (!blob) throw new Error("\u627E\u4E0D\u5230\u5DF2\u4FDD\u5B58\u7684\u56FE\u7247\u80CC\u666F");
              candidateUrl = URL.createObjectURL(blob);
              const image = new Image();
              image.src = candidateUrl;
              await image.decode();
              if (token !== this.renderToken) return;
              const pixels = samplePixels(image);
              this.pictureTone = toneOf(pixels);
              this.commitMedia(host, null, candidateUrl, `url("${candidateUrl}")`);
              this.setPicture({ width: image.naturalWidth, height: image.naturalHeight }, backdropOf(pixels));
              candidateUrl = "";
            } else {
              if (token !== this.renderToken) return;
              this.pictureTone = "dark";
              this.commitMedia(host, null, "", "");
              host.innerHTML = SCENE;
              this.setPicture(SCENE_SIZE, SCENE_BACKDROP);
            }
            this.appliedMediaKey = mediaKey;
            this.failedMediaKey = "";
            this.userPaused = false;
            this.syncPlayback();
          } catch (error) {
            if (token === this.renderToken) {
              if (!this.appliedMediaKey) {
                this.commitMedia(host, null, "", "");
                host.innerHTML = SCENE;
                this.appliedMediaKey = "gradient:";
                this.pictureTone = "dark";
                this.setPicture(SCENE_SIZE, SCENE_BACKDROP);
              }
              this.syncPlayback();
              this.failedMediaKey = mediaKey;
              this.reportError(error);
            }
          } finally {
            if (candidateVideo) this.disposeVideo(candidateVideo);
            if (candidateUrl) URL.revokeObjectURL(candidateUrl);
            if (this.renderToken === token) this.pendingMediaKey = "";
          }
        }
        commitMedia(host, video, objectUrl, background) {
          const previousUrl = this.objectUrl;
          host.querySelectorAll("video").forEach((item) => {
            if (item !== video) this.disposeVideo(item);
          });
          host.replaceChildren(...video ? [video] : []);
          host.style.backgroundImage = background;
          this.objectUrl = objectUrl;
          if (previousUrl && previousUrl !== objectUrl) URL.revokeObjectURL(previousUrl);
        }
        reportState() {
          this.dispatchEvent(new CustomEvent("wallpaper-state", { bubbles: true, composed: true, detail: this.state }));
        }
        /**
         * The text colour “自动” picks: the picture's own brightness, unless it has
         * been shrunk so far that the text mostly sits on the pale frosted backdrop.
         */
        reportTone() {
          if (!this.pictureTone) return;
          const tone = this.coverage < LIGHT_BACKDROP_BELOW ? "light" : this.pictureTone;
          this.dispatchEvent(new CustomEvent("wallpaper-tone", { bubbles: true, composed: true, detail: { tone } }));
        }
        reportError(error) {
          this.dispatchEvent(new CustomEvent("wallpaper-error", {
            bubbles: true,
            composed: true,
            detail: { message: error instanceof Error ? error.message : "\u80CC\u666F\u5A92\u4F53\u52A0\u8F7D\u5931\u8D25" }
          }));
        }
        releaseObjectUrl() {
          this.querySelectorAll(".wallpaper-media video").forEach((video) => this.disposeVideo(video));
          if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
          this.objectUrl = "";
        }
        disposeVideo(video) {
          video.pause();
          video.removeAttribute("src");
          video.load();
          video.remove();
        }
      };
      unmuteTarget = null;
      unmuteListener = null;
      SCENE = `
<svg class="scene" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
        <linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#121a3a"></stop>
            <stop offset="0.32" stop-color="#3a3f74"></stop>
            <stop offset="0.55" stop-color="#9a6390"></stop>
            <stop offset="0.7" stop-color="#e48b7f"></stop>
            <stop offset="0.8" stop-color="#ffc08e"></stop>
        </linearGradient>
        <radialGradient id="scene-sun-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#fff1d6" stop-opacity="1"></stop>
            <stop offset="0.25" stop-color="#ffd7a3" stop-opacity="0.8"></stop>
            <stop offset="1" stop-color="#ff9f7a" stop-opacity="0"></stop>
        </radialGradient>
        <linearGradient id="scene-water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#e9997f"></stop>
            <stop offset="0.35" stop-color="#8a5a82"></stop>
            <stop offset="1" stop-color="#1a1c3d"></stop>
        </linearGradient>
        <linearGradient id="scene-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#8b6a9a"></stop>
            <stop offset="1" stop-color="#b47a8e"></stop>
        </linearGradient>
    </defs>
    <g>
        <rect width="1440" height="720" fill="url(#scene-sky)"></rect>
        <g class="scene-stars" fill="#fff">
            <circle cx="180" cy="80" r="1.4"></circle>
            <circle cx="520" cy="60" r="1.2"></circle>
            <circle cx="1010" cy="70" r="1.3"></circle>
            <circle cx="1320" cy="90" r="1.4"></circle>
            <circle cx="1260" cy="240" r="0.8"></circle>
        </g>
        <g class="scene-stars" fill="#fff">
            <circle cx="340" cy="150" r="1"></circle>
            <circle cx="760" cy="110" r="0.9"></circle>
            <circle cx="1180" cy="160" r="1"></circle>
            <circle cx="90" cy="210" r="0.8"></circle>
        </g>
        <circle class="scene-halo" cx="930" cy="612" r="260" fill="url(#scene-sun-glow)" opacity="0.7"></circle>
        <circle cx="930" cy="640" r="64" fill="#fff0d2"></circle>
        <g class="scene-cloud-a" fill="#ffd9c4" opacity="0.32">
            <ellipse cx="300" cy="380" rx="220" ry="16"></ellipse>
            <ellipse cx="420" cy="366" rx="140" ry="12"></ellipse>
            <ellipse cx="1100" cy="430" rx="260" ry="14"></ellipse>
        </g>
        <g class="scene-cloud-b" fill="#f6b9b0" opacity="0.28">
            <ellipse cx="700" cy="300" rx="300" ry="11"></ellipse>
            <ellipse cx="1240" cy="520" rx="200" ry="10"></ellipse>
            <ellipse cx="160" cy="520" rx="180" ry="9"></ellipse>
        </g>
        <path d="M0 600 L120 560 L230 585 L360 520 L470 566 L600 540 L720 590 L840 560 L980 600 L1100 548 L1230 580 L1340 540 L1440 572 L1440 700 L0 700 Z" fill="url(#scene-far)" opacity="0.75"></path>
        <path d="M0 640 L90 612 L210 650 L330 596 L440 640 L560 618 L680 664 L780 640 L900 676 L1040 630 L1160 668 L1290 620 L1440 650 L1440 712 L0 712 Z" fill="#4a3b6a"></path>
        <path d="M0 690 L140 660 L260 684 L400 650 L520 690 L1000 694 L1120 662 L1260 684 L1440 664 L1440 720 L0 720 Z" fill="#26234a"></path>
        <rect y="712" width="1440" height="188" fill="url(#scene-water)"></rect>
        <g class="scene-glints" fill="#fff3dc">
            <rect x="870" y="726" width="120" height="3" rx="1.5"></rect>
            <rect x="850" y="764" width="160" height="2" rx="1"></rect>
            <rect x="866" y="810" width="128" height="1.6" rx="0.8"></rect>
            <rect x="820" y="866" width="210" height="1.4" rx="0.7"></rect>
        </g>
        <g class="scene-glints" fill="#fff3dc">
            <rect x="890" y="744" width="84" height="2.5" rx="1.2"></rect>
            <rect x="900" y="786" width="62" height="2" rx="1"></rect>
            <rect x="910" y="838" width="44" height="1.6" rx="0.8"></rect>
        </g>
        <path d="M0 760 C200 748 360 772 560 760 C760 748 980 776 1180 760 C1300 752 1380 756 1440 760" stroke="#ffd2b8" stroke-opacity="0.18" stroke-width="1.2" fill="none"></path>
        <path d="M0 820 C240 808 420 832 660 820 C880 808 1080 836 1300 820 C1360 816 1410 818 1440 820" stroke="#ffd2b8" stroke-opacity="0.12" stroke-width="1" fill="none"></path>
    </g>
</svg>`;
    }
  });

  // src/app.ts
  var require_app = __commonJS({
    "src/app.ts"() {
      init_store();
      init_chrome_fallback();
      init_utils();
      init_wallpaper_service();
      init_backup_toast();
      init_bookmark_dialog();
      init_bookmark_index();
      init_dashboard_header();
      init_icons();
      init_glass();
      init_search_box();
      init_settings_panel();
      init_status_strip();
      init_ui_layer();
      init_wallpaper_badge();
      init_wallpaper_surface();
      installChromeFallback();
      var IDLE_DELAY = 8e3;
      var InfinityNewTabApp = class extends HTMLElement {
        wallpaperTone = "dark";
        idleTimer = 0;
        lastActivity = 0;
        listeners = null;
        updateClasses = () => {
          const { appearance } = appStore.state.settings;
          const theme = appearance.theme === "auto" ? this.wallpaperTone : appearance.theme;
          document.body.classList.toggle("theme-light", theme === "light");
          document.body.classList.toggle("theme-dark", theme === "dark");
          document.body.classList.toggle("glass-tinted", appearance.glass === "tinted");
          document.body.classList.toggle("reduce-transparency", appearance.reduceTransparency);
          document.body.classList.toggle("hdr-highlights", appearance.hdrHighlights);
        };
        onStoreChange = (event) => {
          const changes = event.detail?.changes;
          if (!changes || changes.includes("settings.appearance")) this.updateClasses();
          if (!changes || changes.includes("settings.wallpaper")) this.wake();
        };
        async connectedCallback() {
          this.innerHTML = '<div class="app-loading" role="status"><span></span><p>\u6B63\u5728\u8F7D\u5165\u4E66\u7B7E\u2026</p></div>';
          try {
            await appStore.init();
            if (!this.isConnected) return;
            this.updateClasses();
            this.listeners = new AbortController();
            const { signal } = this.listeners;
            this.render(signal);
            if (appStore.warning) notify(appStore.warning, "error", 1e4);
            appStore.addEventListener("warning", () => notify(appStore.warning, "error", 1e4), { signal });
            appStore.addEventListener("change", this.onStoreChange, { signal });
            window.addEventListener("keydown", this.onKeyDown, { signal });
            window.addEventListener("dragover", this.onFileDragOver, { signal });
            window.addEventListener("drop", this.onFileDrop, { signal });
            ["pointermove", "pointerdown", "keydown", "wheel", "focusin"].forEach((type) => {
              window.addEventListener(type, this.wake, { passive: true, capture: true, signal });
            });
            this.wake();
          } catch (error) {
            this.innerHTML = `<div class="app-error"><h1>\u65B0\u6807\u7B7E\u9875\u52A0\u8F7D\u5931\u8D25</h1><p>${escapeHtml(error instanceof Error ? error.message : "\u672A\u77E5\u9519\u8BEF")}</p></div>`;
          }
        }
        disconnectedCallback() {
          this.listeners?.abort();
          this.listeners = null;
          window.clearTimeout(this.idleTimer);
        }
        render(signal) {
          this.addEventListener("wallpaper-error", this.onWallpaperError, { signal });
          this.addEventListener("wallpaper-tone", this.onWallpaperTone, { signal });
          this.innerHTML = `
            <wallpaper-surface></wallpaper-surface>
            <div class="home">
                <header class="top-bar">
                    <status-strip></status-strip>
                    <button class="glass round-button shuffle-wallpaper" type="button" data-glass aria-label="\u6362\u4E00\u4E2A\u5728\u7EBF\u58C1\u7EB8" title="\u6362\u4E00\u4E2A\u5728\u7EBF\u58C1\u7EB8">${ICONS.shuffle}</button>
                    <button class="glass round-button settings-trigger" type="button" data-glass aria-label="\u8BBE\u7F6E" title="\u8BBE\u7F6E">${ICONS.settings}</button>
                </header>
                <main class="hero">
                    <dashboard-header></dashboard-header>
                    <search-box></search-box>
                </main>
                <backup-toast></backup-toast>
                <footer class="home-footer">
                    <bookmark-index></bookmark-index>
                    <wallpaper-badge></wallpaper-badge>
                </footer>
            </div>
            <settings-panel></settings-panel>
            <bookmark-dialog></bookmark-dialog>
            <glass-system></glass-system>
        `;
          this.querySelector(".settings-trigger")?.addEventListener("click", () => this.settings?.open());
          this.querySelector(".shuffle-wallpaper")?.addEventListener("click", (event) => void this.shuffleWallpaper(event.currentTarget));
        }
        get search() {
          return this.querySelector("search-box");
        }
        get settings() {
          return this.querySelector("settings-panel");
        }
        async shuffleWallpaper(button) {
          if (button.classList.contains("is-busy")) return;
          button.classList.add("is-busy");
          button.setAttribute("aria-busy", "true");
          try {
            await useOnlineWallpaper();
          } catch (error) {
            notifyError(error);
          } finally {
            button.classList.remove("is-busy");
            button.removeAttribute("aria-busy");
          }
        }
        /**
         * Any input brings the interface back and restarts the idle countdown. Input
         * only records its time; the one pending timer checks it when it fires.
         */
        wake = () => {
          if (document.body.classList.contains("is-idle")) document.body.classList.remove("is-idle");
          this.lastActivity = Date.now();
          if (!appStore.state.settings.wallpaper.idleHide) {
            window.clearTimeout(this.idleTimer);
            this.idleTimer = 0;
            return;
          }
          if (!this.idleTimer) this.idleTimer = window.setTimeout(this.goIdle, IDLE_DELAY);
        };
        goIdle = () => {
          this.idleTimer = 0;
          const remaining = this.lastActivity + IDLE_DELAY - Date.now();
          if (remaining > 0) {
            this.idleTimer = window.setTimeout(this.goIdle, remaining);
            return;
          }
          if (hasOpenLayer() || isTypingTarget(document.activeElement)) {
            this.wake();
            return;
          }
          document.body.classList.add("is-idle");
        };
        /**
         * A photo or video dropped on the home screen becomes the wallpaper, instead
         * of Chrome leaving the new tab to open the file. The settings window handles
         * its own drops first.
         */
        onFileDragOver = (event) => {
          if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = hasOpenLayer() ? "none" : "copy";
        };
        onFileDrop = (event) => {
          if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) return;
          event.preventDefault();
          if (hasOpenLayer()) return;
          const files = [...event.dataTransfer.files];
          const file = files.find((item) => mediaKindOf(item)) ?? files[0];
          if (!file) return;
          void setDroppedWallpaper(file);
        };
        onWallpaperTone = (event) => {
          this.wallpaperTone = event.detail.tone;
          this.updateClasses();
        };
        onWallpaperError = (event) => {
          notify(`\u80CC\u666F\u52A0\u8F7D\u5931\u8D25\uFF1A${event.detail?.message || "\u672A\u77E5\u9519\u8BEF"}\u3002`, "error", 8e3);
        };
        onKeyDown = (event) => {
          const commandK = event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
          if (commandK && this.search?.hasFocus) {
            event.preventDefault();
            document.activeElement?.blur();
            return;
          }
          if (hasOpenLayer()) return;
          if (commandK || event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !isTypingTarget(event.target)) {
            event.preventDefault();
            this.search?.focusField();
          }
        };
      };
      async function setDroppedWallpaper(file) {
        notify("\u6B63\u5728\u8BBE\u4E3A\u58C1\u7EB8\u2026");
        try {
          await useLocalWallpaper(file);
          notify("\u5DF2\u8BBE\u4E3A\u58C1\u7EB8", "success");
        } catch (error) {
          notifyError(error);
        }
      }
      function isTypingTarget(target) {
        return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target instanceof HTMLElement && target.isContentEditable;
      }
      var elements = [
        ["glass-system", GlassSystem],
        ["wallpaper-surface", WallpaperSurface],
        ["wallpaper-badge", WallpaperBadge],
        ["status-strip", StatusStrip],
        ["dashboard-header", DashboardHeader],
        ["search-box", SearchBox],
        ["bookmark-index", BookmarkIndex],
        ["settings-panel", SettingsPanel],
        ["bookmark-dialog", BookmarkDialog],
        ["backup-toast", BackupToast],
        ["infinity-newtab-app", InfinityNewTabApp]
      ];
      elements.forEach(([name, constructor]) => {
        if (!customElements.get(name)) customElements.define(name, constructor);
      });
    }
  });
  require_app();
})();
