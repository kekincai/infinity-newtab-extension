import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, dataUrlToBlob, sanitizeImportedData, sanitizeSettings } from '../src/core/backup';
import { BOOKMARK_CHUNKS_KEY, bookmarkChunkKey, checkFolders, decodeBookmarks } from '../src/core/bookmark-storage';
import { rankSites } from '../src/core/history';
import { exclusive } from '../src/core/coordinator';
import { backupService } from '../src/core/backup-service';
import { mediaStore, type MediaSnapshot } from '../src/core/media-store';
import { AppStore } from '../src/core/store';
import { useOnlineWallpaper } from '../src/core/wallpaper-service';
import {
    addressFromInput,
    bookmarkIcon,
    bookmarkIconFallback,
    bookmarkIconSrcSet,
    cleanText,
    faviconUrl,
    isAddressLike,
    normalizeUrl,
    siteLabel
} from '../src/core/utils';
import { convexSquircle, precalculateDisplacements } from '../src/components/liquid-optics';

// Chrome 140+ has Uint8Array.fromBase64 and the extension relies on it; Node 24 does not yet, so the
// tests supply a strict stand-in. Without it every data URL decoded to null and backup tests passed for
// the wrong reason.
if (!('fromBase64' in Uint8Array)) {
    Object.defineProperty(Uint8Array, 'fromBase64', {
        value: (text: string) => {
            if (text.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) throw new SyntaxError('Invalid base64');
            return new Uint8Array(Buffer.from(text, 'base64'));
        }
    });
}

const syncData: Record<string, unknown> = {};
const localData: Record<string, unknown> = {};
const sessionData: Record<string, unknown> = {};
let failWrites = false;
let failOnce = '';
let syncReads = 0;
const writes: string[][] = [];

function fault(step: string): void {
    if (failOnce === step) {
        failOnce = '';
        throw new Error('injected ' + step);
    }
}
type ChangeListener = (changes: Record<string, unknown>, areaName: string) => void;
const changeListeners: ChangeListener[] = [];
/** Like Chrome, change events reach every page after the write, this one included. */
function announceChange(keys: string[], areaName = 'sync'): void {
    const changes = Object.fromEntries(keys.map(key => [key, {}]));
    const listeners = [...changeListeners];
    queueMicrotask(() => listeners.forEach(listener => listener(changes, areaName)));
}

const runtime = {
    getURL: (path: string) => `chrome-extension://unit-test${path}`
};
/** Promise-based like Chrome's own storage areas: a refused write rejects. */
function area(data: Record<string, unknown>, areaName = 'sync') {
    return {
        async get(keys: string[] | string | null): Promise<Record<string, unknown>> {
            if (areaName === 'sync') ++syncReads;
            if (keys === null) return { ...data };
            if (typeof keys === 'string') return { [keys]: data[keys] };
            return Object.fromEntries(keys.map((key) => [key, data[key]]));
        },
        async set(values: Record<string, unknown>): Promise<void> {
            fault(areaName + (values.wallpaper ? '.wallpaper' : '.set'));
            if (areaName === 'sync') writes.push(Object.keys(values));
            if (failWrites) throw new Error('quota exceeded');
            Object.assign(data, structuredClone(values));
            announceChange(Object.keys(values), areaName);
        },
        async remove(keys: string[]): Promise<void> {
            fault(areaName + '.remove');
            keys.forEach((key) => delete data[key]);
            announceChange(keys, areaName);
        },
        async clear(): Promise<void> {
            fault(areaName + '.clear');
            const keys = Object.keys(data);
            keys.forEach((key) => delete data[key]);
            announceChange(keys, areaName);
        }
    };
}

(globalThis as any).chrome = {
    runtime,
    storage: {
        sync: area(syncData),
        session: {
            async get() { return structuredClone(sessionData); },
            async set(values: object) { Object.assign(sessionData, structuredClone(values)); },
            async remove(key: string) { delete sessionData[key]; }
        },
        local: area(localData, 'local'),
        onChanged: { addListener: (listener: ChangeListener) => changeListeners.push(listener) }
    }
};
// Queue a barrier after the listeners have requested their reload locks.
async function settle(): Promise<void> {
    await Promise.resolve();
    await exclusive(async () => undefined);
}

const backup = sanitizeImportedData({
    bookmarks: [
        { id: 1, name: 'www.google.com', url: 'https://www.google.com/', icon: '', folder: '全部', order: 0 },
        { id: 2, name: 'www.v2ex.com', url: 'https://www.v2ex.com/', icon: '', folder: '全部', order: 2 },
        { id: 3, name: 'Duplicate', url: 'https://www.v2ex.com/', icon: '', folder: '全部', order: 9 }
    ],
    folders: ['全部'],
    settings: {
        layout: { showClock: true, showSearch: true, showBookmarks: true, unknownSetting: true },
        wallpaper: { type: 'local', value: 'local-1700000000000', blur: 0, overlay: 30 },
        appearance: { clockFormat: '24h', dateFormat: 'long', theme: 'light' }
    }
});

assert.equal(backup.bookmarks.length, 2, '同一文件夹中完全相同的书签必须合并');
assert.equal(backup.bookmarks[0].folder, '全部');
assert.equal(backup.settings.wallpaper.value, 'local-1700000000000');
assert.equal(backup.settings.wallpaper.overlay, 30, '用户自己设的暗化保留');
assert.equal(backup.settings.appearance.theme, 'light', '选择的深色文字原样保留');
assert.equal(sanitizeSettings({}).wallpaper.overlay, 12, '暗化默认值统一为 12');
assert.deepEqual(sanitizeSettings({}).wallpaper.framing, { scale: 1, x: 0.5, y: 0.5 }, '默认取景是铺满屏幕、居中');
assert.deepEqual(sanitizeSettings({ wallpaper: { framing: { scale: 2.5, x: 0.2, y: 0.9 } } }).wallpaper.framing, { scale: 2.5, x: 0.2, y: 0.9 }, '保存的取景原样保留');
assert.deepEqual(sanitizeSettings({ wallpaper: { framing: { scale: 99, x: -3, y: 'bad' } } }).wallpaper.framing, { scale: 5, x: 0, y: 0.5 }, '越界或无效的取景被收回到范围内');
assert.deepEqual(sanitizeSettings({}), DEFAULT_SETTINGS, '缺省设置与 DEFAULT_SETTINGS 一致');

const queryBackup = sanitizeImportedData({
    bookmarks: [
        { id: 1, url: 'https://www.youtube.com/watch?v=AAA' },
        { id: 2, url: 'https://www.youtube.com/watch?v=BBB' },
        { id: 3, url: 'https://docs.google.com/document/d/Abc' },
        { id: 4, url: 'https://docs.google.com/document/d/abc' }
    ]
});
assert.equal(queryBackup.bookmarks.length, 4, '查询串或路径大小写不同的书签是不同的页面，不能合并');
assert.equal(backup.settings.layout.showStatus, true, '缺少的设置取默认值');
assert.equal(backup.settings.appearance.hdrHighlights, true);
assert.equal('unknownSetting' in backup.settings.layout, false, '不认识的设置丢弃');
assert.equal(sanitizeSettings({ appearance: { theme: 'light' } }).appearance.theme, 'light');
assert.equal(sanitizeSettings({ appearance: { theme: 'dark' } }).appearance.theme, 'dark');
assert.equal(sanitizeSettings({ wallpaper: { type: 'local', value: 'online-123' } }).wallpaper.value, 'online-123', '缓存的在线壁纸需要保留版本号以触发刷新');
assert.equal(sanitizeSettings({ wallpaper: { type: 'local', value: 'data:image/png;base64,AAAA' } }).wallpaper.value, '', '壁纸设置里不再接受内嵌图片');
assert.equal(sanitizeSettings({ wallpaper: { type: 'preset', value: 'https://www.dmoe.cc/random.php' } }).wallpaper.type, 'gradient', '不认识的壁纸类型回到默认场景');

const unsafe = sanitizeImportedData({
    bookmarks: [{ id: 1, name: 'bad', url: 'javascript:alert(1)', icon: 'javascript:alert(2)' }],
    folders: ['全部', '<script>'],
    settings: {
        wallpaper: { type: 'bad', value: 'javascript:alert(3)', blur: 99, overlay: -4 },
        appearance: { theme: 'bad' },
        layout: { searchEngine: 'bad' }
    },
    unknown: 'drop me'
});
assert.equal(unsafe.bookmarks.length, 0);
assert.equal((unsafe.settings as any).wallpaper.type, 'gradient');
assert.equal((unsafe.settings as any).wallpaper.value, '');
assert.equal((unsafe.settings as any).wallpaper.blur, 40);
assert.equal((unsafe.settings as any).wallpaper.overlay, 0);
assert.equal('unknown' in unsafe, false);

const extensionPage = 'chrome-extension://hjekpdhdabgkokjbklegnfkogcpjhhhg/index.html';
assert.equal(normalizeUrl(extensionPage), extensionPage, '其他扩展的页面应能作为书签地址');
assert.equal(normalizeUrl('chrome-extension:///index.html'), '', '缺少扩展 ID 的地址必须拒绝');
assert.equal(normalizeUrl('javascript:alert(1)'), '', '危险协议必须继续拒绝');
assert.equal(normalizeUrl('example.com'), 'https://example.com/', '公网地址默认补 https');
assert.equal(normalizeUrl('localhost:3000'), 'http://localhost:3000/', '本机服务默认补 http');
assert.equal(normalizeUrl('192.168.1.1:8080/admin'), 'http://192.168.1.1:8080/admin', 'IP 地址默认补 http');
assert.equal(normalizeUrl('nas.local'), 'http://nas.local/', '.local 地址默认补 http');
assert.equal(normalizeUrl('app.localhost'), 'http://app.localhost/');
assert.equal(normalizeUrl('[::1]:5173'), 'http://[::1]:5173/');
assert.equal(normalizeUrl('https://localhost:8443'), 'https://localhost:8443/', '写明的协议保持不变');

const extensionBackup = sanitizeImportedData({
    bookmarks: [{ id: 'extension-page', name: '扩展页面', url: extensionPage }],
    folders: ['全部']
});
assert.equal(extensionBackup.bookmarks[0].url, extensionPage, '导入备份时应保留扩展页面书签');

const [managedBookmark] = sanitizeImportedData({
    bookmarks: [{ id: 10, name: 'Google', url: 'https://www.google.com/', icon: 'https://www.google.com/s2/favicons?domain=google.com&sz=64' }]
}).bookmarks;
assert.equal(managedBookmark.icon, '', '旧 Google favicon 地址在读取时清空，不再占同步空间');
assert.ok(bookmarkIcon(managedBookmark).includes('size=128'), '没有自定义图标时使用 Chrome 的高尺寸接口');
assert.ok(bookmarkIconSrcSet(managedBookmark).includes('size=256'), '高 DPI 显示应准备更高尺寸的 favicon');
assert.equal(bookmarkIconFallback(managedBookmark), '', 'Chrome favicon 失败时直接显示字母色块');
assert.ok(faviconUrl(managedBookmark.url, 64).includes('size=64'));

const customBookmark = { ...managedBookmark, icon: 'https://assets.example/icon.png' };
assert.equal(bookmarkIcon(customBookmark), customBookmark.icon, '自定义图标不能被导入流程覆盖');
assert.equal(bookmarkIconSrcSet(customBookmark), '', '自定义图标没有 srcset');
assert.ok(bookmarkIconFallback(customBookmark).includes('size=128'), '自定义图标失败时应回退到本地 favicon');

const longUrl = sanitizeImportedData({ bookmarks: [{ url: 'https://long.test/' + 'a'.repeat(2100) }, { url: 'https://short.test/' }] });
assert.deepEqual(longUrl.bookmarks.map(b => b.url), ['https://short.test/'], '超过 2048 字符的网址无法同步保存，导入时过滤');


const ranked = rankSites([
    { url: 'https://www.youtube.com/', title: 'YouTube', visitCount: 1, lastVisitTime: 150 },
    { url: 'https://www.youtube.com/watch?v=1', visitCount: 8, lastVisitTime: 200 },
    { url: 'https://youtube.com/watch?v=2', visitCount: 4, lastVisitTime: 300 },
    { url: 'https://www.v2ex.com/t/1', visitCount: 5, lastVisitTime: 100 },
    { url: 'https://www.google.com/search?q=noise', visitCount: 99, lastVisitTime: 500 }
]);
assert.equal(ranked.length, 2);
assert.equal(ranked[0].host, 'youtube.com');
assert.equal(ranked[0].url, 'https://www.youtube.com/', '应打开实际访问最多的主机名，而不是强行去掉 www');
assert.equal(ranked[0].count, 13);
assert.equal(ranked[0].title, 'YouTube', '首页标题可用时应作为网站名');
assert.equal(ranked[1].title, 'V2EX', '没有首页标题时显示去掉后缀的网站名');
assert.equal(rankSites([{ url: 'https://news.ycombinator.com/item?id=1', visitCount: 3 }])[0].title, 'Hacker News');

// An app on its own port, used under a path and never at the root (a NAS gallery).
const gallery = rankSites([
    { url: 'https://minipc.local:8443/gallery/', title: '图库 · 美图', visitCount: 1368, lastVisitTime: 400 },
    { url: 'https://minipc.local:8443/gallery', title: '图库 · 美图', visitCount: 802, lastVisitTime: 410 },
    { url: 'https://minipc.local:8443/gallery/folders', title: '文件夹 · 美图', visitCount: 741, lastVisitTime: 300 },
    { url: 'https://minipc.local:8443/gallery/?view=years', title: '图库 · 美图', visitCount: 180, lastVisitTime: 200 },
    { url: 'http://minipc.local:3000/', title: 'Other app', visitCount: 5, lastVisitTime: 100 }
]);
assert.equal(gallery.length, 2, '同一台机器不同端口是不同的网站');
assert.equal(gallery[0].host, 'minipc.local:8443', '分组和显示都应带端口');
assert.equal(gallery[0].url, 'https://minipc.local:8443/gallery/', '应保留端口，并打开实际进入的路径，而不是从没访问过的根路径');
assert.equal(gallery[0].title, '美图', '各页面标题共同的结尾就是网站名');
assert.equal(gallery[1].url, 'http://minipc.local:3000/');
assert.equal(rankSites([
    { url: 'https://github.com/', title: 'GitHub', visitCount: 2 },
    { url: 'https://github.com/a/b', title: 'a/b · GitHub', visitCount: 9 },
    { url: 'https://github.com/c/d', title: 'Issues · c/d · GitHub', visitCount: 4 }
])[0].url, 'https://github.com/', '首页访问过时仍打开首页');
// Real GitHub titles end with the repository, not the site: the brand wins.
assert.equal(rankSites([
    { url: 'https://github.com/vercel/next.js/issues', title: 'Issues · vercel/next.js', visitCount: 5 },
    { url: 'https://github.com/vercel/next.js/pulls', title: 'Pull requests · vercel/next.js', visitCount: 4 },
    { url: 'https://github.com/vercel/next.js/pull/1', title: 'fix · Pull Request #1 · vercel/next.js', visitCount: 3 }
])[0].title, 'GitHub', '知名网站用品牌名，不被页面标题的共同结尾盖掉');
// A home page title still beats the shared ending (docs whose pages end in a section name).
assert.equal(rankSites([
    { url: 'https://docs.example.com/', title: 'Example Docs', visitCount: 1 },
    { url: 'https://docs.example.com/install', title: 'Install - Getting Started', visitCount: 5 },
    { url: 'https://docs.example.com/configure', title: 'Configure - Getting Started', visitCount: 5 }
])[0].title, 'Example Docs');
// Only ever opened with a query: the folder it lives in is the way in.
assert.equal(rankSites([
    { url: 'https://nas.local:5001/photo/?album=1', visitCount: 6 },
    { url: 'https://nas.local:5001/photo/?album=2', visitCount: 3 }
])[0].url, 'https://nas.local:5001/photo/');
assert.equal(rankSites([{ url: 'https://nas.local:5001/web/index.html', visitCount: 4 }])[0].url, 'https://nas.local:5001/web/index.html');
// A video page is never the way in, whatever else is missing.
assert.equal(rankSites([{ url: 'https://www.youtube.com/watch?v=1', visitCount: 4 }])[0].url, 'https://www.youtube.com/');
// A brand names the main domain only; a subdomain keeps its own home page title.
assert.equal(rankSites([{ url: 'https://t.bilibili.com/', title: '动态首页-哔哩哔哩', visitCount: 3 }])[0].title, '动态首页-哔哩哔哩');
assert.equal(siteLabel('docs.github.com'), 'GitHub', '没有标题时子域名仍用品牌名');
// Two untitled apps on one machine are told apart by their port.
const ports = rankSites([
    { url: 'http://192.168.1.1:8080/', visitCount: 4 },
    { url: 'http://192.168.1.1:9000/', visitCount: 2 }
]);
assert.deepEqual(ports.map((site) => site.title), ['192.168.1.1:8080', '192.168.1.1:9000']);
// The path comes from the origin that is opened, never stitched from another.
assert.equal(rankSites([
    { url: 'https://shop.com/item?id=1', visitCount: 9 },
    { url: 'https://www.shop.com/store/', visitCount: 2 }
])[0].url, 'https://shop.com/');
assert.equal(siteLabel('www.example.co.uk'), 'Example', '两段式后缀应整体去掉');
assert.equal(siteLabel('docs.python.org'), 'Python');
assert.equal(siteLabel('localhost'), 'localhost');
assert.equal(siteLabel('192.168.1.1'), '192.168.1.1', 'IP 地址保持原样');
assert.equal(isAddressLike('www.google.com'), true);
assert.equal(isAddressLike('www.例子.com'), true);
assert.equal(isAddressLike('www.example.com?a=1'), true);
assert.equal(isAddressLike('www.Example.com'), true);
assert.equal(isAddressLike('www'), false);
assert.equal(isAddressLike('https://v2ex.com/'), true);
assert.equal(isAddressLike('v2ex.com'), true);
assert.equal(isAddressLike('localhost:3000'), true);
assert.equal(isAddressLike('192.168.1.1'), true);
assert.equal(isAddressLike('Google'), false);
assert.equal(isAddressLike('Next.js'), false, '带点号的框架名或版本号不应被当作网址');
assert.equal(isAddressLike('Vue.js'), false);
assert.equal(isAddressLike('Node.js'), false);
assert.equal(isAddressLike('Socket.IO'), false);
assert.equal(isAddressLike('v2.0'), false);
assert.equal(rankSites([
    { url: 'http://portal.example/', title: '301 Moved', visitCount: 1 },
    { url: 'https://portal.example/', title: 'Portal Home', visitCount: 20 }
])[0].title, 'Portal Home', '首页标题应取自实际主访问源，而非先出现的跳转页');

const opticalSamples = precalculateDisplacements(55, 63, convexSquircle, 1.5, 128);
assert.equal(opticalSamples.length, 128, '折射场必须覆盖 SVG 颜色通道的 128 个径向取样位置');
assert.ok(opticalSamples.every(Number.isFinite));
assert.ok(Math.abs(opticalSamples.at(-1) ?? 0) < Math.abs(opticalSamples[0]), '位移应从玻璃边缘向平面区域平滑衰减');
assert.ok(Math.max(...opticalSamples.map(Math.abs)) > 70, '凸面 squircle 必须产生可见的物理位移');
assert.ok(convexSquircle(0.5) > 0.9, '凸面 squircle 应保持平滑的内侧曲率');


async function testTransactions(): Promise<void> {
    Object.assign(syncData, {
        [BOOKMARK_CHUNKS_KEY]: 1,
        [bookmarkChunkKey(0)]: [
            { id: 'a', name: 'A', url: 'https://a.example/', icon: '', folder: '全部', order: 0 },
            { id: 'b', name: 'B', url: 'https://b.example/', icon: '', folder: '全部', order: 1 },
            { id: 'c', name: 'C', url: 'https://c.example/', icon: '', folder: 'POM', order: 0 }
        ],
        folders: ['全部', 'POM'],
        settings: sanitizeSettings({}),
        recentSearches: []
    });
    const store = new AppStore();
    await store.init();
    await store.moveBookmark('a', 'POM');
    assert.equal(store.state.bookmarks.length, 3, '移动不能复制书签');
    assert.deepEqual(store.state.bookmarks.filter((bookmark) => bookmark.folder === 'POM').map((bookmark) => bookmark.id).sort(), ['a', 'c']);
    assert.deepEqual(store.state.bookmarks.filter((bookmark) => bookmark.folder === '全部').map((bookmark) => bookmark.id), ['b']);

    await store.moveBookmark('a', 'POM', 'c');
    assert.deepEqual(
        store.state.bookmarks.filter((bookmark) => bookmark.folder === 'POM').sort((left, right) => left.order - right.order).map((bookmark) => bookmark.id),
        ['a', 'c'],
        '同文件夹排序不能复制数据'
    );

    const extensionBookmark = await store.addBookmark({ name: '扩展页面', url: extensionPage, icon: '', folder: '全部' });
    assert.equal(extensionBookmark.url, extensionPage, '新增书签应接受 chrome-extension 页面');

    assert.equal(syncData[BOOKMARK_CHUNKS_KEY], 1);

    for (let index = 0; index < 150; index += 1) {
        await store.addBookmark({ name: `站点 ${index}`, url: `https://site-${index}.example.com/some/longer/path?ref=${index}`, icon: '', folder: '全部' });
    }
    const chunkCount = Number(syncData[BOOKMARK_CHUNKS_KEY]);
    assert.ok(chunkCount > 1, '大量书签必须拆分为多个同步分片');
    for (let index = 0; index < chunkCount; index += 1) {
        const key = bookmarkChunkKey(index);
        const bytes = new TextEncoder().encode(key + JSON.stringify(syncData[key])).length;
        assert.ok(bytes < 8192, `分片 ${key} 超过 chrome.storage.sync 单项 8KB 上限：${bytes}`);
    }
    const reloaded = new AppStore();
    await reloaded.init();
    assert.equal(reloaded.state.bookmarks.length, store.state.bookmarks.length, '分片存储读回后书签数量必须一致');

    const trimmed = store.state.bookmarks.filter((bookmark) => String(bookmark.name).startsWith('站点'));
    for (const bookmark of trimmed) await store.deleteBookmark(bookmark.id);
    assert.equal(syncData[BOOKMARK_CHUNKS_KEY], 1);
    assert.equal(bookmarkChunkKey(1) in syncData, false, '书签减少后多余的分片应被清理');

    await assert.rejects(
        store.addBookmark({ name: 'Big icon', url: 'https://big.example/', icon: `data:image/png;base64,${'A'.repeat(5000)}`, folder: '全部' }),
        /图标过大/,
        '过大的内嵌图标会撑爆同步配额，必须拒绝'
    );
    await assert.rejects(
        store.addBookmark({ name: 'Bad icon', url: 'https://bad-icon.example/', icon: 'http://insecure.example/a.png', folder: '全部' }),
        /图标网址必须以 https/,
        '无效协议的自定义图标应明确提示而不是静默丢弃'
    );
    await assert.rejects(
        store.addBookmark({ name: 'Long icon', url: 'https://long-icon.example/', icon: `https://assets.example/${'a'.repeat(2050)}.png`, folder: '全部' }),
        /图标网址过长/
    );

    const countBeforeFailure = store.state.bookmarks.length;
    failWrites = true;
    await assert.rejects(store.addBookmark({ name: 'D', url: 'https://d.example/', icon: '', folder: '全部' }), /quota exceeded/);
    failWrites = false;
    assert.equal(store.state.bookmarks.length, countBeforeFailure, '写入失败时内存状态必须回滚');
}

/** B1: two pages that differ only in the query must both survive a reload and later saves. */
async function testQueryBookmarksSurvive(): Promise<void> {
    const store = new AppStore();
    await store.init();
    await store.addBookmark({ name: '', url: 'https://www.youtube.com/watch?v=AAA', icon: '', folder: 'POM' });
    await store.addBookmark({ name: '', url: 'https://www.youtube.com/watch?v=BBB', icon: '', folder: 'POM' });
    const reloaded = new AppStore();
    await reloaded.init();
    const urls = () => reloaded.state.bookmarks.filter((bookmark) => bookmark.folder === 'POM').map((bookmark) => bookmark.url);
    assert.ok(urls().includes('https://www.youtube.com/watch?v=AAA') && urls().includes('https://www.youtube.com/watch?v=BBB'), '重新打开后两条都在');
    await reloaded.addFolder('稍后');
    await reloaded.renameFolder('POM', '收藏');
    const again = new AppStore();
    await again.init();
    assert.equal(again.state.bookmarks.filter((bookmark) => bookmark.url.includes('watch?v=')).length, 2, '之后的写入不能把其中一条从存储里删掉');
}

/** B6: a tab opened earlier must not overwrite what another tab saved since. */
async function testTabsDoNotOverwriteEachOther(): Promise<void> {
    const first = new AppStore();
    const second = new AppStore();
    await first.init();
    await second.init();
    await first.addBookmark({ name: 'From A', url: 'https://tab-a.example/', icon: '', folder: '全部' });
    await settle();
    assert.ok(second.state.bookmarks.some((bookmark) => bookmark.url === 'https://tab-a.example/'), '另一个标签页的修改要同步到这里');
    let changes: string[] = [];
    second.addEventListener('change', (event) => { changes = (event as CustomEvent).detail.changes; });
    await first.updateSettings('appearance', { glass: 'tinted' });
    await settle();
    assert.deepEqual(changes, ['settings.appearance'], '只通知实际变化的部分');
    await second.addBookmark({ name: 'From B', url: 'https://tab-b.example/', icon: '', folder: '全部' });
    await settle();
    const stored = new AppStore();
    await stored.init();
    const urls = stored.state.bookmarks.map((bookmark) => bookmark.url);
    assert.ok(urls.includes('https://tab-a.example/') && urls.includes('https://tab-b.example/'), '两个标签页的书签都要保留');
    assert.equal(stored.state.settings.appearance.glass, 'tinted');

    let otherTab = 0;
    let ownTab = 0;
    first.addEventListener('change', () => { otherTab += 1; });
    second.addEventListener('change', () => { ownTab += 1; });
    await second.saveRecentSearch('only once');
    await settle();
    assert.equal(otherTab, 1, '别的标签页的写入会通知这里');
    assert.equal(ownTab, 1, '自己写入的回声不会再次通知');
}

async function testImportDropsExtraChunks(): Promise<void> {
    const store = new AppStore();
    await store.init();
    const many = Array.from({ length: 120 }, (_, index) => ({ id: index, url: `https://many-${index}.example.com/a/long/path?ref=${index}`, folder: '全部', order: index }));
    await store.replaceImportedData(sanitizeImportedData({ bookmarks: many }));
    assert.ok(Number(syncData[BOOKMARK_CHUNKS_KEY]) > 1);
    await store.replaceImportedData(sanitizeImportedData({ bookmarks: [] }));
    assert.equal(syncData[BOOKMARK_CHUNKS_KEY], 0);
    assert.equal(bookmarkChunkKey(1) in syncData, false, '导入较少的书签时清掉多余的分片');
}

/** The wallpaper names media only this device has, so its settings stay on this device. */
async function testWallpaperStaysOnDevice(): Promise<void> {
    const clear = (data: Record<string, unknown>) => Object.keys(data).forEach((key) => delete data[key]);
    clear(syncData);
    clear(localData);
    const store = new AppStore(async () => true);
    await store.init();
    await store.updateSettings('wallpaper', { type: 'local', value: 'local-1', blur: 8 });
    await store.updateSettings('appearance', { glass: 'tinted' });
    assert.equal((localData.wallpaper as any).value, 'local-1', '壁纸设置写在本机');
    assert.equal('wallpaper' in (syncData.settings as any), false, '同步的设置里没有壁纸');
    assert.equal((syncData.settings as any).appearance.glass, 'tinted', '其余设置照常同步');

    // Another device's synced choice from before 3.7.1: taken over only with the media it names.
    clear(syncData);
    clear(localData);
    syncData.settings = { appearance: { glass: 'tinted' }, wallpaper: { type: 'video', value: 'local-9', blur: 4, idleHide: false, framing: { scale: 2, x: 0.2, y: 0.3 } } };
    const without = new AppStore(async () => false);
    await without.init();
    assert.equal(without.state.settings.wallpaper.type, 'gradient', '本机没有那段视频：回到默认场景');
    assert.deepEqual(without.state.settings.wallpaper.framing, { scale: 1, x: 0.5, y: 0.5 }, '别的设备的取景不带过来');
    assert.equal(without.state.settings.wallpaper.idleHide, false, '其他壁纸偏好保留');
    assert.equal((localData.wallpaper as any).type, 'gradient', '迁移结果写进本机，只迁移一次');

    clear(localData);
    const withMedia = new AppStore(async () => true);
    await withMedia.init();
    assert.equal(withMedia.state.settings.wallpaper.value, 'local-9', '本机有这段视频：沿用原来的设置');
    assert.equal(withMedia.state.settings.wallpaper.blur, 4);

    // A save on another device no longer reaches this device's wallpaper.
    syncData.settings = { ...(syncData.settings as object), wallpaper: { type: 'local', value: 'local-77' } };
    const later = new AppStore(async () => true);
    await later.init();
    assert.equal(later.state.settings.wallpaper.value, 'local-9', '同步区里的旧壁纸设置不再生效');
}

testTransactions()
    .then(testQueryBookmarksSurvive)
    .then(testTabsDoNotOverwriteEachOther)
    .then(testImportDropsExtraChunks)
    .then(testWallpaperStaysOnDevice)
    .then(testInputAndBackups)
    .then(testConcurrentCommits)
    .then(testMediaTransactions)
    .then(testDownloadBudget)
    .then(() => console.log('TypeScript core tests passed.'))
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });

async function freshStorage(): Promise<void> {
    await settle();
    changeListeners.length = 0;
    for (const area of [localData, syncData]) for (const key of Object.keys(area)) delete area[key];
    writes.length = 0;
}

async function testInputAndBackups(): Promise<void> {
    assert.equal(addressFromInput('[::1]:5173'), 'http://[::1]:5173/');
    assert.equal(addressFromInput('nas.local?key=123'), 'http://nas.local/?key=123');
    assert.equal(addressFromInput('example.com#intro'), 'https://example.com/#intro');
    assert.equal(addressFromInput('例子.测试'), 'https://xn--fsqu00a.xn--0zwm56d/');
    assert.equal(await dataUrlToBlob('data:image/png;base64,YQ==')!.text(), 'a', 'Base64 数据应真正解码');
    const codecs = dataUrlToBlob('data:video/webm; codecs="vp8, opus";base64,YWJj');
    assert.equal(codecs?.type, 'video/webm', '含逗号的 MIME 参数不能截断数据');
    assert.equal(await codecs!.text(), 'abc');
    assert.equal(addressFromInput('GitHub.com'), 'https://github.com/');
    assert.equal(addressFromInput('socket.io'), 'https://socket.io/');
    assert.equal(addressFromInput('example.photography/about'), 'https://example.photography/about', '带路径时任何域名都算网址');
    for (const input of ['hello world', 'git', 'person@example.org', 'javascript:alert(0)', 'Vue.js', 'Next.js', 'package.json', 'styles.css']) {
        assert.equal(addressFromInput(input), '', `${input} 应作为搜索`);
    }
    assert.equal(cleanText('a'.repeat(199) + '😀', 200), 'a'.repeat(199));
    assert.doesNotThrow(() => encodeURIComponent(cleanText('\uD800', 200)));
    assert.equal(sanitizeSettings({ wallpaper: { framing: { scale: 0.03 } } }).wallpaper.framing.scale, 0.03);
    const hosts = ['mail.google.com', 'docs.google.com', 'drive.google.com'];
    assert.deepEqual(rankSites(hosts.map(host => ({ url: 'https://' + host }))).map(site => site.host).sort(), hosts.sort());
    const version = '2.0';
    for (const data of [{}, { bookmarks: {} }, { bookmarks: [null, {}] },
        { bookmarks: [], settings: { wallpaper: { type: 'video' } } }]) {
        await assert.rejects(backupService.prepare({ version, data }));
    }
    for (const localMedia of [null, { image: 'data:image/png;base64,!!!' }, { video: 'data:image/png;base64,YQ==' }]) {
        await assert.rejects(backupService.prepare({ version, data: { bookmarks: [] }, localMedia }));
    }
    const folders = Array.from({ length: 35 }, (_, i) => '书'.repeat(78) + i);
    assert.throws(() => checkFolders(folders), /8 KB/);
    await assert.rejects(backupService.prepare({ version, data: { bookmarks: [], folders } }), /8 KB/);
    const entries = [7, '7', ' ', 'recovered-1'].map((id, i) => ({ id, url: 'https://site.test/' + i }));
    const { state, dropped } = await backupService.prepare({ version, data: { bookmarks: [...entries, entries[0], null] } });
    assert.equal(dropped, 2);
    assert.equal(new Set(state.bookmarks.map(b => String(b.id))).size, 4);
    assert.ok(state.bookmarks.every(b => String(b.id).trim()));
    await freshStorage();
    const store = new AppStore();
    await store.init();
    await store.replaceImportedData(state);
    await store.deleteBookmark(7);
    assert.deepEqual(store.state.bookmarks.map(b => b.url), entries.slice(1).map(e => e.url));
    console.log('Inputs, Unicode, history, backup preflight, folder budget and IDs passed.');
}

async function testConcurrentCommits(): Promise<void> {
    await freshStorage();
    const tabs = Array.from({ length: 6 }, () => new AppStore());
    await Promise.all(tabs.map(t => t.init()));
    const entry = (i: number) => ({ name: 'item ' + i, url: 'https://test.example/' + i, folder: '全部', icon: '' });
    await Promise.all(Array.from({ length: 36 }, (_, i) => tabs[i % tabs.length].addBookmark(entry(i))));
    await settle();
    const [a,b] = tabs;
    for (const tab of tabs) assert.equal(new Set(tab.state.bookmarks.map(item => item.url)).size, 36);
    assert.ok(a.state.lastBackupPrompt > 0);
    await Promise.all([a.updateSettings('layout', { saveSearches: false }), b.updateSettings('appearance', { glass: 'tinted' })]);
    await a.saveRecentSearch('private');
    assert.equal(a.state.settings.appearance.glass, 'tinted');
    assert.deepEqual(a.state.recentSearches, []);
    // Drain both sync notifications before measuring only the local write.
    await settle();
    syncReads = 0;
    await a.updateSettings('wallpaper', { blur: 23 });
    await settle();
    assert.equal(syncReads, 0);
    for (const tab of tabs) assert.equal(tab.state.settings.wallpaper.blur, 23);
    await assert.rejects(a.addFolder('书签'), /保留/);
    await a.addFolder('old');
    await b.deleteFolder('old');
    await assert.rejects(a.renameFolder('old', 'new'), /已被删除/);
    await assert.rejects(a.addBookmark({ ...entry(40), folder: 'old' }), /已被删除/);
    const many = sanitizeImportedData({ bookmarks: Array.from({ length: 180 }, (_, i) => ({ ...entry(i), id: i })) });
    await a.replaceImportedData(many);
    const valid = structuredClone(syncData);
    assert.ok(Number(valid.bookmarkChunks) >= 3);
    for (const count of [null, -1, 1.5, '3', 513]) assert.throws(() => decodeBookmarks({ bookmarkChunks: count }));
    delete syncData['bookmarks.1'];
    announceChange(['bookmarks.1']);
    await settle();
    assert.equal(a.state.bookmarks.length, 180);
    assert.match(a.warning, /不完整/);
    await assert.rejects(b.addBookmark(entry(500)), /不完整/);
    const cold = new AppStore();
    await cold.init();
    assert.match(cold.warning, /不完整/);
    await assert.rejects(cold.snapshot(true), /不完整/);
    const recovery = await cold.snapshot(false);
    assert.equal(recovery.recovered, true);
    assert.equal(recovery.state.bookmarks.length, 180);
    syncData['bookmarks.1'] = (valid['bookmarks.1'] as unknown[]).slice(1);
    await assert.rejects(a.deleteBookmark(2), /不完整/);
    syncData['bookmarks.1'] = valid['bookmarks.1'];
    announceChange(['bookmarks.1']);
    await settle();
    assert.equal(cold.state.bookmarks.length, 180);
    assert.equal(a.warning, '');
    syncData['bookmarks.1'] = (syncData['bookmarks.1'] as object[]).map(row => Object.fromEntries(Object.entries(row).reverse()));
    await a.updateBookmark(0, { ...entry(0), name: 'edit 0' });
    assert.deepEqual(writes.at(-1)?.sort(), ['bookmarkDigest', 'bookmarks.0']);
    failOnce = 'sync.remove';
    await a.replaceImportedData(sanitizeImportedData({ bookmarks: [entry(0)] }));
    assert.ok('bookmarks.1' in syncData);
    await b.addBookmark(entry(1));
    assert.equal('bookmarks.1' in syncData, false);
    assert.equal(decodeBookmarks(syncData).length, 2);
    console.log('Six stores, concurrent saves, stale folders, chunk detection, retries and write counts passed.');
}

async function testMediaTransactions(): Promise<void> {
    await freshStorage();
    syncData.settings = { wallpaper: { type: 'video', value: 'local-99' } };
    const failed = new AppStore(async () => { throw Error('IDB'); });
    await failed.init();
    assert.match(failed.warning, /重试/);
    assert.equal(localData.wallpaper, undefined);
    // A local-area echo while localData.wallpaper is still missing must not wipe the in-memory wallpaper.
    announceChange([], 'local');
    await settle();
    assert.equal(failed.state.settings.wallpaper.value, 'local-99');
    const a = new AppStore(async () => true);
    const b = new AppStore(async () => true);
    await Promise.all([a.init(), b.init()]);
    assert.equal(a.state.settings.wallpaper.value, 'local-99');
    const old = { image: null, video: new Blob(['old']) };
    const next = { image: new Blob(['next']), video: null };
    let media: MediaSnapshot = old;
    let undo: { id: string; media: MediaSnapshot } | null = null;
    const { swap, finish } = mediaStore;
    mediaStore.swap = async (id, data) => { fault('swap'); undo = { id, media }; media = data; };
    mediaStore.finish = async (id, rollback) => {
        fault('finish');
        if (undo?.id === id && rollback) media = undo.media;
        undo = null;
    };
    try {
        const state = sanitizeImportedData({ bookmarks: [{ url: 'https://test.example' }], settings: { wallpaper: { type: 'local', value: 'local-101' } } });
        const previous = structuredClone(syncData);
        for (const step of ['local.set', 'swap', 'local.wallpaper', 'sync.set', 'sync.clear']) {
            failOnce = step;
            await assert.rejects(step === 'sync.clear' ? a.reset() : a.replaceImportedData(state, next), /injected/);
            const reopened = new AppStore();
            await reopened.init();
            assert.deepEqual(syncData, previous);
            assert.equal(reopened.state.settings.wallpaper.value, 'local-99');
            assert.equal(media, old);
            assert.equal(undo, null);
        }
        failOnce = 'finish';
        await a.replaceImportedData(state, next);
        const reopened = new AppStore();
        await reopened.init();
        assert.equal(reopened.state.settings.wallpaper.value, 'local-101');
        assert.equal(media, next);
        assert.equal(undo, null);
        assert.equal(localData.pendingMedia, null);
        await Promise.all([
            a.replaceWallpaper({ type: 'local', value: 'local-102' }, next),
            b.replaceWallpaper({ type: 'video', value: 'local-103' }, old)
        ]);
        assert.equal((localData.wallpaper as any).type, media.video ? 'video' : 'local');
        const before = localData.wallpaper;
        await a.replaceImportedData(state);
        assert.deepEqual(localData.wallpaper, before);
        await mediaStore.swap('aborted', next);
        localData.pendingMedia = { operation: 'import', id: 'aborted', previous: before, prepared: true };
        localData.wallpaper = state.settings.wallpaper;
        await new AppStore().init();
        assert.deepEqual(localData.wallpaper, before);
        assert.equal(media, old);
        await a.reset();
        assert.deepEqual(syncData, {});
        assert.deepEqual(sessionData, {});
        assert.deepEqual(media, { image: null, video: null });
        assert.equal(localData.pendingMedia, null);
    } finally {
        Object.assign(mediaStore, { swap, finish });
    }
    console.log('Migration retry, injected media failures, restart, concurrent replacements and reset passed.');
}

async function testDownloadBudget(): Promise<void> {
    const original = globalThis.fetch;
    let cancelled = false;
    const chunk = new Uint8Array(1024 * 1024);
    globalThis.fetch = async () => new Response(new ReadableStream({
        pull(controller) { controller.enqueue(chunk); },
        cancel() { cancelled = true; }
    }), { headers: { 'Content-Type': 'image/png' } });
    try {
        await assert.rejects(useOnlineWallpaper(), /过大/);
        assert.ok(cancelled);
    } finally {
        globalThis.fetch = original;
    }
    console.log('Oversized stream cancelled without Content-Length.');
}
