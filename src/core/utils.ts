import type { Bookmark } from './types';

export const DEFAULT_ICON = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHZpZXdCb3g9IjAgMCAzMiAzMiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHJ4PSI4IiBmaWxsPSIjNjM2NmYxIi8+PHBhdGggZD0iTTE2IDhWMjRNOCAxNkgyNCIgc3Ryb2tlPSJ3aGl0ZSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4=';
const BOOKMARK_PROTOCOLS = new Set(['http:', 'https:', 'chrome-extension:']);
/** Hosts that usually serve plain HTTP: this machine, IP addresses and the local network. */
const LOCAL_HOST = /^(localhost|.+\.localhost|.+\.local|\d{1,3}(\.\d{1,3}){3}|\[[\da-f:.]+\])$/i;

/** Bookmarks outside any folder are stored under this name, as they were in every earlier version. */
export const ROOT_FOLDER = '全部';

export function clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value));
}

export function escapeHtml(value: unknown): string {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

/** Adds a scheme when there is none: https for the web, http for local servers such as `localhost:3000`. */
export function normalizeUrl(value: unknown): string {
    if (typeof value !== 'string' || !value.trim()) return '';
    const text = value.trim();
    const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(text);
    let url = URL.parse(hasScheme ? text : `https://${text}`);
    if (url && !hasScheme && LOCAL_HOST.test(url.hostname)) url = URL.parse(`http://${text}`);
    return url && BOOKMARK_PROTOCOLS.has(url.protocol) && url.hostname ? url.href : '';
}

/**
 * The address typed into the search field, or '' for a search. A bare name
 * needs a known top-level domain, so `Vue.js` or `package.json` stay
 * searches; with a scheme, port, path or query any domain counts.
 */
export function addressFromInput(text: string): string {
    if (/\s/.test(text)) return '';
    const url = URL.parse(normalizeUrl(text));
    if (!url) return '';
    if (/^[a-z][a-z\d+.-]*:\/\//i.test(text)) return url.href;
    if (url.username || url.password) return '';
    if (LOCAL_HOST.test(url.hostname)) return url.href;
    const tld = url.hostname.replace(/\.$/, '').split('.').slice(1).pop()?.toLowerCase() ?? '';
    if (isKnownTld(tld)) return url.href;
    return /^[a-z]{2,}$/.test(tld) && /[:/?#]/.test(text) ? url.href : '';
}

export function sanitizeRemoteUrl(value: unknown, allowImageData = false): string {
    if (typeof value !== 'string') return '';
    const text = value.trim();
    if (allowImageData && text.startsWith('data:image/')) return text;
    const url = URL.parse(text);
    return url?.protocol === 'https:' ? url.href : '';
}

export function cleanText(value: unknown, maxLength: number): string {
    return typeof value === 'string' ? value.trim().toWellFormed().slice(0, maxLength).replace(/[\uD800-\uDBFF]$/, '') : '';
}

export function cleanDisplayName(value: unknown): string {
    return cleanText(value, 160)
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .replace(/\/.*$/, '');
}

const TWO_LEVEL_SUFFIXES = new Set([
    'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'com.hk', 'com.tw', 'co.jp', 'ne.jp', 'or.jp',
    'co.kr', 'co.uk', 'org.uk', 'ac.uk', 'com.au', 'co.nz', 'com.br', 'co.in', 'com.sg'
]);

/** Sites better known by another name than their host. */
const HOST_NAMES: Record<string, string> = {
    'mail.google.com': 'Gmail',
    'docs.google.com': 'Google 文档',
    'drive.google.com': 'Google 云端硬盘',
    'translate.google.com': 'Google 翻译',
    'maps.google.com': 'Google 地图',
    'music.youtube.com': 'YouTube Music',
    'news.ycombinator.com': 'Hacker News',
    'developer.mozilla.org': 'MDN',
    'chat.openai.com': 'ChatGPT'
};

/** The usual spelling of names that plain capitalisation gets wrong. */
const BRAND_NAMES: Record<string, string> = {
    '163': '网易',
    baidu: '百度',
    bgm: 'Bangumi',
    bilibili: 'Bilibili',
    chatgpt: 'ChatGPT',
    douban: '豆瓣',
    github: 'GitHub',
    icloud: 'iCloud',
    jd: '京东',
    linkedin: 'LinkedIn',
    moegirl: '萌娘百科',
    myanimelist: 'MyAnimeList',
    npmjs: 'npm',
    openai: 'OpenAI',
    pixiv: 'pixiv',
    qq: 'QQ',
    sspai: '少数派',
    stackoverflow: 'Stack Overflow',
    taobao: '淘宝',
    v2ex: 'V2EX',
    weibo: '微博',
    youtube: 'YouTube',
    zhihu: '知乎'
};

/** “www.github.com” → “GitHub”, “example.co.uk” → “Example”: a site's name without its domain suffix. */
export function siteLabel(hostname: string): string {
    const host = hostname.toLowerCase().replace(/^www\./, '');
    const known = knownSiteName(host);
    if (known) return known;
    if (!host.includes('.') || /^[\d.]+$/.test(host) || host.includes(':')) return host;
    const label = domainLabel(host);
    return Object.hasOwn(BRAND_NAMES, label) ? BRAND_NAMES[label] : label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * The name of a well-known site (GitHub, 知乎, Gmail), or null for any other
 * host. A brand only names its main domain: t.bilibili.com is a part of the
 * site with its own name, not a second “Bilibili”.
 */
export function knownSiteName(hostname: string): string | null {
    const host = hostname.toLowerCase().replace(/^www\./, '');
    if (Object.hasOwn(HOST_NAMES, host)) return HOST_NAMES[host];
    if (!host.includes('.') || /^[\d.]+$/.test(host) || host.includes(':')) return null;
    const parts = host.split('.');
    if (parts.length - suffixLength(parts) !== 1) return null;
    const name = domainLabel(host);
    return Object.hasOwn(BRAND_NAMES, name) ? BRAND_NAMES[name] : null;
}

function suffixLength(parts: string[]): number {
    return parts.length > 2 && TWO_LEVEL_SUFFIXES.has(parts.slice(-2).join('.')) ? 2 : 1;
}

function domainLabel(host: string): string {
    const parts = host.split('.');
    return parts[parts.length - suffixLength(parts) - 1] ?? host;
}

const COMMON_TLDS = new Set([
    'com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'io', 'co', 'ai', 'app', 'dev', 'me', 'cc', 'tv', 'gg',
    'cn', 'hk', 'tw', 'jp', 'kr', 'uk', 'de', 'fr', 'au', 'ca', 'in', 'sg', 'br', 'nz', 'ru', 'nl', 'eu', 'us',
    'ch', 'se', 'no', 'es', 'it', 'pl', 'be', 'at', 'info', 'biz', 'xyz', 'top', 'site', 'online', 'tech',
    'page', 'run', 'moe', 'ac', 'so', 'sh', 'to', 'fm', 'ly', 'im', 'is', 'la', 'pro', 'cloud', 'space',
    'blog', 'shop', 'store', 'art', 'wiki', 'club', 'vip', 'fun', 'icu', 'live', 'life', 'news', 'design',
    'studio', 'link', 'one', 'mx', 'ar', 'cl', 'vn', 'th', 'ph', 'tr', 'ua', 'cz', 'dk', 'fi', 'pt', 'ie',
    'gr', 'hu', 'ro', 'za', 'il', 'kz',
    'local', 'localhost', 'test', 'example', 'internal'
]);

function isKnownTld(tld: string): boolean {
    return COMMON_TLDS.has(tld) || tld.startsWith('xn--');
}

/** True for names that are only an address, such as “www.google.com” or “https://v2ex.com/”. */
export function isAddressLike(value: string): boolean {
    const text = value.trim();
    if (!text || /\s/.test(text)) return false;
    if (/^https?:\/\//i.test(text)) return Boolean(URL.parse(text));
    const parsed = URL.parse(`https://${text}`);
    if (!parsed || parsed.username || parsed.password) return false;
    const host = parsed.hostname;
    // `www.` says address on its own, whatever the domain or letter case.
    if (/^www\./i.test(text)) return host.indexOf('.', 4) > 4;
    if (LOCAL_HOST.test(host)) return true;
    if (!host.includes('.')) return false;
    if (!isKnownTld(host.slice(host.lastIndexOf('.') + 1).toLowerCase())) return false;
    // A bare mixed-case `Name.TLD` without port or path (e.g. `Socket.IO`) is a brand title, not a URL.
    if (!parsed.port && !text.includes('/') && text !== text.toLowerCase()) return false;
    return true;
}

export function truncate(value: unknown, maxLength: number): string {
    const text = String(value ?? '');
    return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}…`;
}

/**
 * Old versions stored Google's favicon service as a bookmark's icon. Such an
 * address is dropped when bookmarks are read or saved: Chrome's local favicon
 * cache serves the same picture without sending the address to a third party.
 */
export function isManagedFavicon(value: unknown): boolean {
    return /^https:\/\/www\.google\.com\/s2\/favicons/i.test(String(value ?? ''));
}

export function faviconUrl(pageUrl: string, size = 128): string {
    const page = URL.parse(pageUrl);
    const favicon = URL.parse(chrome.runtime.getURL('/_favicon/'));
    if (!page || !favicon) return DEFAULT_ICON;
    favicon.searchParams.set('pageUrl', page.href);
    favicon.searchParams.set('size', String(size));
    return favicon.href;
}

export function faviconSrcSet(pageUrl: string): string {
    return [64, 128, 256]
        .map((size) => `${faviconUrl(pageUrl, size)} ${size}w`)
        .join(', ');
}

export function bookmarkIcon(bookmark: Bookmark): string {
    return bookmark.icon || faviconUrl(bookmark.url);
}

export function bookmarkIconSrcSet(bookmark: Bookmark): string {
    return bookmark.icon ? '' : faviconSrcSet(bookmark.url);
}

/** A custom icon that fails (or is too small) falls back to Chrome's favicon; Chrome's own falls back to a letter tile. */
export function bookmarkIconFallback(bookmark: Bookmark): string {
    return bookmark.icon ? faviconUrl(bookmark.url) : '';
}

export function compareBookmarks(left: Bookmark, right: Bookmark): number {
    return left.order - right.order || String(left.id).localeCompare(String(right.id));
}
