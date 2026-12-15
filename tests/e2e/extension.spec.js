const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

// Serve only the extension assets to all tabs in this test. No port, external
// requests, or shared test profile is required.
test.beforeEach(async ({ context }) => {
    const assets = new Set(['/newtab.html', '/styles.css', '/modules/app.js', '/icons/icon-16.png', '/icons/icon-48.png', '/icons/icon-128.png']);
    await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== 'http://127.0.0.1:4173' || !assets.has(url.pathname)) return route.abort();
        return route.fulfill({ path: path.join(__dirname, '../..', url.pathname) });
    });
});

const PIXEL_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const initialData = {
    bookmarks: [
        { id: 1, name: 'www.google.com', url: 'https://www.google.com/', icon: '', folder: '全部', order: 0 },
        { id: 2, name: 'GitHub', url: 'https://github.com/', icon: '', folder: '全部', order: 1 },
        { id: 3, name: 'Bilibili', url: 'https://www.bilibili.com/', icon: '', folder: 'POM', order: 0 }
    ],
    folders: ['全部', 'POM'],
    settings: {
        layout: { showClock: true, showSearch: true, showBookmarks: true, showStatus: true, showRecent: true, searchEngine: 'google' },
        wallpaper: { type: 'gradient', value: '', blur: 0, overlay: 12, idleHide: false },
        appearance: { clockFormat: '24h', dateFormat: 'long' }
    },
    recentSearches: ['二次元壁纸'],
    lastBackupPrompt: 4102444800000
};

const historyItems = [
    { url: 'https://www.youtube.com/watch?v=1', visitCount: 8, lastVisitTime: 300 },
    { url: 'https://www.youtube.com/watch?v=2', visitCount: 5, lastVisitTime: 200 },
    { url: 'https://www.v2ex.com/t/1', visitCount: 4, lastVisitTime: 100 },
    { url: 'https://www.google.com/search?q=noise', visitCount: 99, lastVisitTime: 400 }
];

async function installChromeMock(page, seed = initialData, options = {}) {
    await page.addInitScript(({ seed, history, options }) => {
        const syncKey = 'infinity-e2e-sync';
        const localKey = 'infinity-e2e-local';
        if (localStorage.getItem(syncKey) === null) {
            // Stored the way the extension stores bookmarks: in numbered chunks.
            const { bookmarks, ...rest } = seed;
            localStorage.setItem(syncKey, JSON.stringify({ ...rest, bookmarkChunks: 1, 'bookmarks.0': bookmarks }));
            localStorage.setItem(localKey, '{}');
        }
        const readArea = (key) => JSON.parse(localStorage.getItem(key) || '{}');
        const listeners = [];
        const announce = (key, before, after) => {
            const changes = {};
            for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
                if (JSON.stringify(before[name]) !== JSON.stringify(after[name])) changes[name] = { oldValue: before[name], newValue: after[name] };
            }
            if (Object.keys(changes).length) listeners.forEach(listener => listener(changes, key === syncKey ? 'sync' : 'local'));
        };
        window.addEventListener('storage', event => {
            if ([syncKey, localKey].includes(event.key)) announce(event.key, JSON.parse(event.oldValue || '{}'), JSON.parse(event.newValue || '{}'));
        });
        const writeArea = (key, value) => {
            const before = readArea(key);
            localStorage.setItem(key, JSON.stringify(value));
            setTimeout(() => announce(key, before, value), 0);
        };
        const selectKeys = (data, keys) => {
            if (keys === null || keys === undefined) return { ...data };
            if (typeof keys === 'string') return { [keys]: data[keys] };
            if (Array.isArray(keys)) return Object.fromEntries(keys.map((key) => [key, data[key]]));
            return {};
        };
        // Like Chrome's own APIs: a promise, and the callback too when one is passed.
        const reply = (value, callback) => {
            callback?.(value);
            return Promise.resolve(value);
        };
        const storageArea = (key) => ({
            get(keys, callback) { return reply(selectKeys(readArea(key), keys), callback); },
            set(values, callback) { writeArea(key, { ...readArea(key), ...values }); return reply(undefined, callback); },
            remove(keys, callback) {
                const data = readArea(key);
                for (const name of Array.isArray(keys) ? keys : [keys]) delete data[name];
                writeArea(key, data);
                return reply(undefined, callback);
            },
            clear(callback) { writeArea(key, {}); return reply(undefined, callback); },
            getBytesInUse(_keys, callback) { return reply(new TextEncoder().encode(localStorage.getItem(key) || '').length, callback); }
        });
        const battery = Object.assign(new EventTarget(), { level: 0.82, charging: false });
        navigator.getBattery = async () => battery;
        const removals = [];
        window.__clearHistory = () => {
            history.length = 0;
            removals.forEach(listener => listener({ allHistory: true }));
        };
        if (options.failIndexedDB) {
            Object.defineProperty(indexedDB, 'open', {
                configurable: true,
                value() { throw new DOMException('模拟 IndexedDB 失败', 'InvalidStateError'); }
            });
        }
        const openedTabs = [];
        const navigations = [];
        window.chrome = {
            runtime: { id: 'e2e-infinity-newtab', lastError: null, getURL: () => `${location.origin}/icons/icon-48.png` },
            storage: {
                sync: storageArea(syncKey),
                local: storageArea(localKey),
                onChanged: { addListener(listener) { listeners.push(listener); } }
            },
            tabs: {
                query(_query, callback) { return reply([], callback); },
                getCurrent() { return Promise.resolve({ id: 99 }); },
                update(id, properties, callback) {
                    // Opening a page in this tab (an extension page cannot be reached with a plain link).
                    if (properties?.url) navigations.push({ id, url: properties.url });
                    return reply(undefined, callback);
                },
                create(properties) { openedTabs.push(properties); return Promise.resolve({ id: openedTabs.length, ...properties }); }
            },
            windows: { update(_id, _properties, callback) { return reply(undefined, callback); } },
            downloads: { search(_query, callback) { return reply([], callback); }, show() {} },
            history: { onVisitRemoved: { addListener(listener) { removals.push(listener); } }, search(_query, callback) { return reply(history, callback); } }
        };
        window.__readMockSync = () => {
            const data = readArea(syncKey);
            // Mirror src/core/bookmark-storage.ts so assertions see one logical list.
            if (Number.isInteger(data.bookmarkChunks)) {
                data.bookmarks = Array.from({ length: data.bookmarkChunks }, (_, index) => data[`bookmarks.${index}`] || []).flat();
            }
            return data;
        };
        window.__readRawSync = () => readArea(syncKey);
        window.__readMockLocal = () => readArea(localKey);
        window.__readOpenedTabs = () => [...openedTabs];
        window.__readNavigations = () => [...navigations];
    }, { seed, history: historyItems, options });
}

async function openExtension(page, seed = initialData, options = {}) {
    const errors = [];
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('pageerror', (error) => errors.push(error.message));
    await installChromeMock(page, seed, options);
    await page.goto('/newtab.html');
    await expect(page.locator('.index-group[data-folder="全部"] [data-bookmark-id]')).toHaveCount(seed.bookmarks.filter((bookmark) => (bookmark.folder || '全部') === '全部').length);
    return errors;
}

/** Reports an emulated HDR screen so the WebGPU rim layer starts on an SDR test display. */
async function emulateHdrScreen(page) {
    await page.addInitScript(() => {
        const original = window.matchMedia.bind(window);
        window.matchMedia = (query) => original(query.includes('dynamic-range: high') ? '(min-width: 0px)' : query);
    });
}

async function glassFilter(locator) {
    return locator.evaluate((element) => {
        const filter = document.getElementById(element.dataset.glassFilter || '');
        return {
            id: element.dataset.glassFilter,
            backdrop: getComputedStyle(element).backdropFilter,
            width: element.offsetWidth,
            mapWidth: Number(filter?.querySelector('feImage')?.getAttribute('width')),
            mapHeight: Number(filter?.querySelector('feImage')?.getAttribute('height')),
            height: element.offsetHeight,
            bend: Number(filter?.querySelector('feDisplacementMap')?.getAttribute('scale'))
        };
    });
}

async function openSettings(page, pane = 'appearance') {
    await page.locator('.settings-trigger').click();
    await expect(page.locator('.settings-window')).toHaveAttribute('open');
    if (pane !== 'appearance') await page.locator(`.settings-nav-item[data-pane="${pane}"]`).click();
    await expect(page.locator(`.settings-pane[data-pane="${pane}"]`)).toBeVisible();
}

function overlaps(a, b) {
    return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

test('renders the clock, search and every bookmark on one screen', async ({ page }) => {
    const errors = await openExtension(page);
    await expect(page).toHaveTitle('Infinity New Tab');
    await expect(page.locator('infinity-newtab-app')).toHaveCount(1);
    // Bookmarks saved under their bare address show the site's name without the domain suffix.
    await expect(page.locator('[data-bookmark-id="1"] .index-name')).toHaveText('Google');
    await expect(page.locator('.battery-capsule')).toContainText('82%');
    await expect(page.locator('.media-capsule, .download-capsule')).toHaveCount(0);
    await expect(page.locator('.hero-time')).toHaveText(/^\d{2}:\d{2}$/);
    await expect(page.locator('wallpaper-badge')).not.toContainText('Twilight Bay');
    await expect(page.locator('.wallpaper-pause')).toBeVisible();
    await expect(page.locator('.wallpaper-media .scene')).toHaveCount(1);

    // Every group is listed at once: loose bookmarks, each folder, then the frequent sites.
    await expect(page.locator('.index-title')).toHaveText(['书签', 'POM', '常访问']);
    await expect(page.locator('.index-group[data-folder="POM"] [data-bookmark-id]')).toHaveCount(1);
    await expect(page.locator('.index-group.is-recent .index-link')).toHaveCount(2);
    await expect(page.locator('.index-group.is-recent .index-name')).toHaveText(['YouTube', 'V2EX']);
    // The clock sits top-left and the bookmarks along the bottom, leaving the middle to the wallpaper.
    const layout = await page.evaluate(() => {
        const hero = document.querySelector('.hero').getBoundingClientRect();
        const index = document.querySelector('.index').getBoundingClientRect();
        return {
            heroRight: hero.right,
            heroBottom: hero.bottom,
            indexTop: index.top,
            indexBottom: index.bottom,
            width: innerWidth,
            height: innerHeight,
            pageScroll: document.documentElement.scrollHeight > innerHeight
        };
    });
    expect(layout.heroRight).toBeLessThan(layout.width / 2);
    expect(layout.heroBottom).toBeLessThan(layout.height / 3);
    expect(layout.indexTop).toBeGreaterThan(layout.height * 0.6);
    expect(layout.indexBottom).toBeLessThanOrEqual(layout.height);
    expect(layout.pageScroll).toBe(false);

    // Every control on the wallpaper is its own refracting glass; there is no shared lens any more.
    await expect(page.locator('glass-system')).toHaveCount(1);
    await expect(page.locator('.hdr-glass-layer')).toHaveCount(1);
    const glass = await page.locator('[data-glass]').evaluateAll((elements) => elements
        .filter((element) => element.getClientRects().length)
        .map((element) => ({ filter: element.dataset.glassFilter, backdrop: getComputedStyle(element).backdropFilter })));
    expect(glass.length).toBeGreaterThanOrEqual(4);
    expect(glass.every((item) => item.filter && item.backdrop.includes(`url("#${item.filter}")`))).toBe(true);
    expect(await page.locator('.hero-time').evaluate((element) => getComputedStyle(element).textShadow)).not.toBe('none');
    const bodyWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(1440);
    expect(errors).toEqual([]);
});

test('adds another extension page as a bookmark', async ({ page }) => {
    const errors = await openExtension(page);
    const extensionPage = 'chrome-extension://hjekpdhdabgkokjbklegnfkogcpjhhhg/index.html';
    await page.locator('.index-group[data-folder="全部"] [data-add-folder]').click();
    const dialog = page.getByRole('dialog', { name: '添加书签' });
    await expect(dialog).toBeVisible();
    await dialog.locator('input[name="url"]').fill(extensionPage);
    await dialog.locator('input[name="name"]').fill('扩展工具');
    await dialog.getByRole('button', { name: '保存' }).click();
    const link = page.locator('.index-link', { hasText: '扩展工具' });
    await expect(link).toHaveAttribute('href', extensionPage);
    // A plain click opens it here, as any other bookmark would; the middle button opens it in the background.
    await link.click();
    await expect.poll(() => page.evaluate(() => window.__readNavigations())).toEqual([{ id: 99, url: extensionPage }]);
    expect(await page.evaluate(() => window.__readOpenedTabs())).toEqual([]);
    await link.click({ button: 'middle' });
    await expect.poll(() => page.evaluate(() => window.__readOpenedTabs())).toEqual([{ url: extensionPage, active: false }]);
    await expect(page).toHaveURL(/\/newtab\.html$/);
    const stored = await page.evaluate(() => window.__readMockSync().bookmarks);
    expect(stored.some((bookmark) => bookmark.url === extensionPage)).toBe(true);
    expect(errors).toEqual([]);
});

test('gives every glass control a refraction filter sized to it', async ({ page }) => {
    const errors = await openExtension(page);
    const shuffle = await glassFilter(page.locator('.shuffle-wallpaper'));
    const settings = await glassFilter(page.locator('.settings-trigger'));
    const search = await glassFilter(page.locator('.search-field'));
    for (const item of [shuffle, settings, search]) {
        expect(item.backdrop).toContain(`url("#${item.id}")`);
        expect(item.mapWidth).toBe(item.width);
        expect(item.mapHeight).toBe(item.height);
        expect(item.bend).toBeGreaterThan(4);
    }
    // Controls of the same size and corner share one filter.
    expect(settings.id).toBe(shuffle.id);
    expect(search.id).not.toBe(shuffle.id);
    expect(await page.locator('.glass-filters filter').count()).toBeLessThanOrEqual(await page.locator('[data-glass]').count());

    // A control that changes size releases the filter of its old shape.
    const field = page.locator('.search-field');
    for (let width = 300; width < 400; width += 5) {
        await field.evaluate((element, value) => { element.style.width = `${value}px`; }, width);
        await expect.poll(() => field.evaluate((element) => element.offsetWidth)).toBe(width);
    }
    await field.evaluate((element) => element.style.removeProperty('width'));
    await expect.poll(async () => page.locator('.glass-filters filter').count())
        .toBeLessThanOrEqual(await page.locator('[data-glass]').count());
    expect(errors).toEqual([]);
});

test('bends the backdrop at the rim of the glass', async ({ page }) => {
    const errors = await openExtension(page);
    await page.addStyleTag({ content: `
        body { background: repeating-linear-gradient(90deg, #101828 0 6px, #ff3f9f 6px 12px, #61d8ff 12px 18px) !important; }
        wallpaper-surface { display: none !important; }
    ` });
    await page.mouse.move(10, 500);
    const button = page.locator('.settings-trigger');
    const box = await button.boundingBox();
    const clip = { x: box.x - 2, y: box.y - 2, width: box.width + 4, height: box.height + 4 };
    await page.waitForTimeout(200);
    const refracted = await page.screenshot({ clip });
    const backdrop = await button.evaluate((element) => element.style.getPropertyValue('--glass-backdrop'));
    await button.evaluate((element) => element.style.setProperty('--glass-backdrop', 'blur(1.2px) saturate(1.6) brightness(1.04)'));
    await page.waitForTimeout(200);
    const flat = await page.screenshot({ clip });
    await button.evaluate((element, value) => element.style.setProperty('--glass-backdrop', value), backdrop);
    const changedRimPixels = await page.evaluate(async ([a, b]) => {
        const read = async src => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + src;
            await img.decode();
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            return ctx.getImageData(0, 0, img.width, img.height);
        };
        const [first, second] = await Promise.all([read(a), read(b)]);
        const { width, height } = first;
        let changes = 0;
        for (let y = 0; y < height; ++y) for (let x = 0; x < width; ++x) {
            const radius = Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2) / (width / 2);
            if (radius < 0.55 || radius > 0.9) continue;
            const offset = (y * width + x) * 4;
            if ([0, 1, 2].some(c => Math.abs(first.data[offset+c] - second.data[offset+c]) >= 8)) changes++;
        }
        return changes;
    }, [refracted.toString('base64'), flat.toString('base64')]);
    expect(changedRimPixels).toBeGreaterThan(10);
    expect(errors).toEqual([]);
});

test('lights the glass under the pointer', async ({ page }) => {
    const errors = await openExtension(page);
    const field = page.locator('.search-field');
    const box = await field.boundingBox();
    await page.mouse.move(box.x + 60, box.y + 12);
    await expect.poll(() => field.evaluate((element) => Number.parseFloat(element.style.getPropertyValue('--glint-x')))).toBeCloseTo(60, 0);
    expect(await field.evaluate((element) => Number.parseFloat(element.style.getPropertyValue('--glint-y')))).toBeCloseTo(12, 0);
    await expect.poll(() => field.evaluate((element) => getComputedStyle(element, '::after').opacity)).toBe('1');
    await page.mouse.move(720, 500);
    await expect.poll(() => field.evaluate((element) => getComputedStyle(element, '::after').opacity)).toBe('0');
    expect(errors).toEqual([]);
});

test('draws HDR rims only for glass that is visible', async ({ page }) => {
    await emulateHdrScreen(page);
    const errors = await openExtension(page);
    const layer = page.locator('.hdr-glass-layer');
    await expect.poll(() => layer.getAttribute('data-hdr-renderer')).not.toBeNull();
    test.skip(await layer.getAttribute('data-hdr-renderer') !== 'webgpu', 'WebGPU is not available in this browser');
    await expect(layer).toHaveClass(/is-visible/);
    const visibleGlass = await page.locator('[data-glass]').evaluateAll((elements) => elements.filter((element) => element.getClientRects().length).length);
    await page.mouse.move(720, 500);
    await expect(layer).toHaveAttribute('data-hdr-count', String(visibleGlass));
    // The settings window covers the home screen, so its controls stop drawing rims.
    await page.locator('.settings-trigger').click();
    await expect(page.locator('.settings-window')).toHaveAttribute('open');
    await page.mouse.move(700, 400);
    await expect(layer).toHaveAttribute('data-hdr-count', '0');
    expect(errors).toEqual([]);
});

test('moves and reorders bookmarks without duplication', async ({ page }) => {
    const errors = await openExtension(page);
    const pom = page.locator('.index-group[data-folder="POM"]');
    await page.locator('[data-bookmark-id="1"]').dragTo(pom.locator('.index-heading'));
    await expect(page.locator('.index-group[data-folder="全部"] [data-bookmark-id]')).toHaveCount(1);
    await expect(pom.locator('[data-bookmark-id]')).toHaveCount(2);
    let stored = await page.evaluate(() => window.__readMockSync());
    expect(stored.bookmarks).toHaveLength(3);
    expect(stored.bookmarks.find((bookmark) => String(bookmark.id) === '1').folder).toBe('POM');

    // Dropping on a bookmark puts the dragged one above it.
    await pom.locator('[data-bookmark-id="1"]').dragTo(pom.locator('[data-bookmark-id="3"]'));
    await expect(pom.locator('[data-bookmark-id]').first()).toHaveAttribute('data-bookmark-id', '1');
    stored = await page.evaluate(() => window.__readMockSync());
    expect(stored.bookmarks).toHaveLength(3);
    const pomOrder = stored.bookmarks.filter((bookmark) => bookmark.folder === 'POM').sort((a, b) => a.order - b.order).map((bookmark) => String(bookmark.id));
    expect(pomOrder).toEqual(['1', '3']);
    expect(new Set(stored.bookmarks.map((bookmark) => String(bookmark.id))).size).toBe(3);

    // Dropping on the lower half of the next bookmark moves the dragged one below it.
    const below = pom.locator('[data-bookmark-id="3"]');
    const box = await below.boundingBox();
    await pom.locator('[data-bookmark-id="1"]').dragTo(below, { targetPosition: { x: 12, y: box.height - 3 } });
    await expect(pom.locator('[data-bookmark-id]').first()).toHaveAttribute('data-bookmark-id', '3');
    await expect.poll(async () => pomOrderOf(await page.evaluate(() => window.__readMockSync()))).toEqual(['3', '1']);

    // The context menu reorders from the keyboard, and the bookmark keeps focus for the next step.
    await pom.locator('[data-bookmark-id="1"]').focus();
    // What Shift+F10 sends (Playwright's keyboard does not): a contextmenu event at 0,0 on the focused link.
    await pom.locator('[data-bookmark-id="1"]').dispatchEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 0, clientY: 0 });
    await expect(page.getByRole('menuitem', { name: '下移' })).toHaveCount(0);
    await page.getByRole('menuitem', { name: '上移' }).press('Enter');
    await expect.poll(async () => pomOrderOf(await page.evaluate(() => window.__readMockSync()))).toEqual(['1', '3']);
    await expect(pom.locator('[data-bookmark-id]').first()).toHaveAttribute('data-bookmark-id', '1');
    await expect(pom.locator('[data-bookmark-id="1"]')).toBeFocused();
    expect(errors).toEqual([]);
});

function pomOrderOf(stored) {
    return stored.bookmarks.filter((bookmark) => bookmark.folder === 'POM').sort((a, b) => a.order - b.order).map((bookmark) => String(bookmark.id));
}

test('persists layout, theme and local wallpaper controls', async ({ page }) => {
    const errors = await openExtension(page);
    await openSettings(page, 'widgets');
    const settingsLayout = await page.locator('.settings-window').evaluate((window) => {
        const sidebar = window.querySelector('.settings-sidebar').getBoundingClientRect();
        const content = window.querySelector('.settings-content').getBoundingClientRect();
        return {
            // The layout width: the window may still be scaling in, which a bounding box would include.
            width: window.offsetWidth,
            sidebarBeside: sidebar.right <= content.left + 1,
            overflowFree: window.scrollWidth <= window.clientWidth
        };
    });
    expect(settingsLayout.width).toBe(820);
    expect(settingsLayout.sidebarBeside).toBe(true);
    expect(settingsLayout.overflowFree).toBe(true);
    await page.locator('input[data-toggle="showStatus"]').uncheck();
    await expect(page.locator('status-strip')).toBeHidden();
    await page.locator('input[data-toggle="showBookmarks"]').uncheck();
    await expect(page.locator('bookmark-index')).toBeHidden();
    await page.locator('input[data-toggle="showBookmarks"]').check();
    await expect(page.locator('bookmark-index')).toBeVisible();

    await page.locator('.settings-nav-item[data-pane="appearance"]').click();
    await page.locator('[data-segment="clockFormat"] [data-value="12h"]').click();
    await expect(page.getByRole('radio', { name: '12 小时' })).toBeChecked();
    // The thumb slides under the chosen option.
    const clock = page.locator('[data-segment="clockFormat"]');
    const twelveHour = await clock.locator('[data-value="12h"]').evaluate((label) => label.offsetLeft);
    await expect.poll(() => clock.evaluate((element) => Number.parseFloat(getComputedStyle(element, '::before').left))).toBeCloseTo(twelveHour, 0);
    const switches = page.locator('.settings-pane[data-pane="appearance"] .switch');
    await expect(switches).toHaveCount(2);
    await switches.first().locator('input').evaluate((input) => { window.__retainedSwitch = input; });
    const hdrToggle = page.locator('input[data-toggle="hdrHighlights"]');
    await expect(hdrToggle).toBeChecked();
    await hdrToggle.uncheck();
    await expect(page.locator('body')).not.toHaveClass(/hdr-highlights/);
    await hdrToggle.check();
    await expect(page.locator('body')).toHaveClass(/hdr-highlights/);
    await page.locator('input[data-toggle="reduceTransparency"]').check();
    await expect(page.locator('body')).toHaveClass(/reduce-transparency/);
    await page.locator('[data-segment="theme"] [data-value="dark"]').click();
    await expect(page.locator('body')).toHaveClass(/theme-dark/);
    await page.locator('.settings-close').click();
    await expect(page.locator('.settings-window')).not.toHaveAttribute('open');
    await page.locator('.settings-trigger').click();
    // Panes are built once: reopening keeps the same controls.
    expect(await page.evaluate(() => (
        window.__retainedSwitch?.isConnected
        && window.__retainedSwitch === document.querySelector('input[data-toggle="hdrHighlights"]')
    ))).toBe(true);

    await page.locator('.settings-nav-item[data-pane="wallpaper"]').click();
    const sliders = page.locator('.settings-pane[data-pane="wallpaper"] input.slider');
    await expect(sliders).toHaveCount(2);
    const overlayRange = page.locator('input[name="overlay"]');
    await overlayRange.fill('45');
    await expect(overlayRange).toHaveCSS('--progress', '75%');
    await expect(page.locator('.setting-row', { has: overlayRange }).locator('output')).toHaveText('45%');
    await page.locator('.upload-wallpaper input').setInputFiles({
        name: 'wallpaper.png',
        mimeType: 'image/png',
        buffer: Buffer.from(PIXEL_PNG, 'base64')
    });
    await expect.poll(() => page.evaluate(() => window.__readMockLocal().wallpaper.type)).toBe('local');
    await expect(page.locator('.wallpaper-name')).toHaveText('本地图片');
    await expect(page.locator('[data-segment="wallpaperKind"] [data-value="image"]')).toHaveClass(/is-active/);
    await page.reload();
    await expect(page.locator('.wallpaper-media')).toHaveCSS('background-image', /blob:/);
    await expect(page.locator('.wallpaper-pause')).toBeHidden();
    const stored = await page.evaluate(() => window.__readMockSync().settings);
    expect(stored.layout.showStatus).toBe(false);
    expect(stored.layout.showBookmarks).toBe(true);
    // The picture is only on this device, and so is the choice of it.
    expect(stored).not.toHaveProperty('wallpaper');
    expect(stored.appearance.theme).toBe('dark');
    expect(stored.appearance.clockFormat).toBe('12h');
    expect(stored.appearance.hdrHighlights).toBe(true);
    expect(stored.appearance.reduceTransparency).toBe(true);
    expect(errors).toEqual([]);
});

/** A DataTransfer holding one file, as Photos hands over a dragged or copied picture. */
function fileTransfer(page, { name, type, base64 }) {
    return page.evaluateHandle(({ name, type, base64 }) => {
        const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], name, { type }));
        return transfer;
    }, { name, type, base64 });
}

test('takes a wallpaper dropped onto or pasted into the wallpaper settings', async ({ page }) => {
    const errors = await openExtension(page);
    await openSettings(page, 'wallpaper');
    const card = page.locator('.wallpaper-card');
    await expect(page.locator('.wallpaper-hint')).toContainText('拖到这里');

    // A drop outside the wallpaper pane is caught (no navigation) but ignored.
    await page.locator('.settings-nav-item[data-pane="data"]').click();
    let transfer = await fileTransfer(page, { name: 'photo.png', type: 'image/png', base64: PIXEL_PNG });
    await page.locator('.settings-pane[data-pane="data"]').dispatchEvent('dragover', { dataTransfer: transfer });
    await page.locator('.settings-pane[data-pane="data"]').dispatchEvent('drop', { dataTransfer: transfer });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__readMockLocal().wallpaper.type)).toBe('gradient');
    await expect(page).toHaveURL(/\/newtab\.html$/);

    // Dragging over the card highlights it; dropping saves the picture.
    await page.locator('.settings-nav-item[data-pane="wallpaper"]').click();
    await card.dispatchEvent('dragover', { dataTransfer: transfer });
    await expect(card).toHaveClass(/is-drop-target/);
    await card.dispatchEvent('drop', { dataTransfer: transfer });
    await expect(card).not.toHaveClass(/is-drop-target/);
    await expect.poll(() => page.evaluate(() => window.__readMockLocal().wallpaper.type)).toBe('local');
    await expect(page.locator('.wallpaper-name')).toHaveText('本地图片');
    const dropped = await page.evaluate(() => window.__readMockLocal().wallpaper.value);

    // A picture copied in Photos (⌘C) arrives as a pasted image file.
    transfer = await fileTransfer(page, { name: 'image.png', type: 'image/png', base64: PIXEL_PNG });
    await page.evaluate((clipboardData) => {
        document.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    }, transfer);
    await expect.poll(() => page.evaluate(() => window.__readMockLocal().wallpaper.value)).not.toBe(dropped);

    // HEIC photos get a way out instead of a decoding error.
    transfer = await fileTransfer(page, { name: 'IMG_0001.HEIC', type: '', base64: PIXEL_PNG });
    await card.dispatchEvent('dragover', { dataTransfer: transfer });
    await card.dispatchEvent('drop', { dataTransfer: transfer });
    await expect(page.locator('.toast.is-error')).toContainText('HEIC');

    // Text still pastes into the settings search.
    await page.locator('.settings-search input').focus();
    await page.evaluate(() => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', '暗化');
        document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    });
    expect(await page.evaluate(() => window.__readMockLocal().wallpaper.type)).toBe('local');
    expect(errors).toEqual([]);
});

test('moves through the wallpaper type buttons without opening anything', async ({ page }) => {
    const errors = await openExtension(page);
    await openSettings(page, 'wallpaper');
    let chooserOpened = false;
    page.on('filechooser', () => { chooserOpened = true; });
    const kinds = page.locator('[data-segment="wallpaperKind"] button');
    await kinds.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(kinds.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(kinds.nth(2)).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(300);
    expect(chooserOpened).toBe(false);
    expect(await page.evaluate(() => window.__readMockLocal().wallpaper.type)).toBe('gradient');
    // Enter is what starts the action.
    const chooser = page.waitForEvent('filechooser');
    await page.keyboard.press('Enter');
    expect((await chooser).isMultiple()).toBe(false);
    expect(errors).toEqual([]);
});

test('filters settings across every pane', async ({ page }) => {
    const errors = await openExtension(page);
    await openSettings(page);
    await page.locator('.settings-search input').fill('暂停');
    await expect(page.locator('.settings-pane:visible')).toHaveCount(1);
    await expect(page.locator('.setting-row:visible')).toHaveCount(2);
    await page.locator('.settings-search input').fill('新标签页');
    await expect(page.locator('.setting-row:visible').first()).toContainText('在新标签页打开书签');
    await page.locator('.settings-search input').fill('不存在的设置');
    await expect(page.locator('.settings-empty')).toBeVisible();
    await page.locator('.settings-nav-item[data-pane="data"]').click();
    await expect(page.locator('.settings-search input')).toHaveValue('');
    await expect(page.locator('.sync-summary')).toHaveText('3 个书签 · 1 个文件夹');
    await expect(page.getByRole('tab', { name: '数据' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: '数据' })).toBeVisible();

    // Escape first empties the search, and only a second Escape closes the window.
    await page.locator('.settings-search input').fill('暂停');
    await page.keyboard.press('Escape');
    await expect(page.locator('.settings-search input')).toHaveValue('');
    await expect(page.locator('.settings-window')).toHaveAttribute('open');
    await page.keyboard.press('Escape');
    await expect(page.locator('.settings-window')).not.toHaveAttribute('open');
    await expect(page.locator('.settings-trigger')).toBeFocused();
    expect(errors).toEqual([]);
});

test('keeps the previous wallpaper when IndexedDB storage fails', async ({ page }) => {
    const errors = await openExtension(page, initialData, { failIndexedDB: true });
    await openSettings(page, 'wallpaper');
    await page.locator('.upload-wallpaper input').setInputFiles({
        name: 'wallpaper.png',
        mimeType: 'image/png',
        buffer: Buffer.from(PIXEL_PNG, 'base64')
    });
    await expect(page.locator('.toast.is-error')).toContainText('IndexedDB');
    const state = await page.evaluate(() => ({ sync: window.__readMockSync(), local: window.__readMockLocal() }));
    // The wallpaper settings were taken over from sync into this device's storage on load, and stayed as they were.
    expect(state.local.wallpaper).toMatchObject(initialData.settings.wallpaper);
    expect(state.local).not.toHaveProperty('localImageWallpaper');
    expect(state.local).not.toHaveProperty('localVideoWallpaper');
    expect(errors).toEqual([]);
});

test('reports native video playback failures instead of swallowing them', async ({ page }) => {
    const videoBase64 = fs.readFileSync(require.resolve('../fixtures/wallpaper.webm')).toString('base64');
    await page.addInitScript(() => {
        Object.defineProperty(HTMLMediaElement.prototype, 'play', {
            configurable: true,
            value() { return Promise.reject(new DOMException('模拟播放失败', 'NotSupportedError')); }
        });
    });
    const errors = await openExtension(page);
    await page.evaluate(async (encodedVideo) => {
        const database = await new Promise((resolve, reject) => {
            const request = indexedDB.open('infinity-wallpaper', 1);
            request.onupgradeneeded = () => {
                if (!request.result.objectStoreNames.contains('wallpapers')) request.result.createObjectStore('wallpapers');
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const bytes = Uint8Array.from(atob(encodedVideo), (character) => character.charCodeAt(0));
        await new Promise((resolve, reject) => {
            const transaction = database.transaction('wallpapers', 'readwrite');
            transaction.objectStore('wallpapers').put(new Blob([bytes], { type: 'video/webm' }), 'video');
            transaction.oncomplete = resolve;
            transaction.onerror = () => reject(transaction.error);
        });
        database.close();
        const { wallpaper } = window.__readMockLocal();
        await chrome.storage.local.set({ wallpaper: { ...wallpaper, type: 'video', value: 'local-1' } });
    }, videoBase64);
    await page.reload();
    await expect(page.locator('.app-notice')).toBeVisible();
    await expect(page.locator('.app-notice')).toContainText('背景加载失败');
    await expect(page.locator('.wallpaper-media .scene')).toBeVisible();
    await expect(page.locator('.wallpaper-media video')).toHaveCount(0);
    expect(errors).toEqual([]);
});

async function readDownload(download) {
    const parts = [];
    for await (const chunk of await download.createReadStream()) parts.push(chunk);
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

test('imports and exports 2.0 backups and refuses older ones', async ({ page }) => {
    const errors = await openExtension(page);
    const importFile = async (name, backup) => {
        await page.locator('.import-data input').setInputFiles({
            name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup))
        });
        if (backup.version !== '2.0') return;
        await expect(page.getByRole('alertdialog')).toContainText('从备份恢复');
        await page.getByRole('alertdialog').getByRole('button', { name: '恢复' }).click();
    };
    await openSettings(page, 'data');

    // A 1.0 backup is refused and nothing changes.
    await importFile('legacy-backup.json', {
        version: '1.0',
        data: { bookmarks: [{ id: 10, name: 'www.v2ex.com', url: 'https://www.v2ex.com/', order: 0 }], folders: ['全部'] }
    });
    await expect(page.locator('.toast.is-error')).toContainText('只支持 2.0 格式的备份');
    expect((await page.evaluate(() => window.__readMockSync())).bookmarks).toHaveLength(3);

    await importFile('backup.json', {
        version: '2.0',
        exportDate: '2026-11-11T08:00:00.000Z',
        data: {
            bookmarks: [{ id: 10, name: 'www.v2ex.com', url: 'https://www.v2ex.com/', icon: '', folder: '全部', order: 0 }],
            folders: ['全部'],
            settings: { wallpaper: { type: 'gradient', value: '', blur: 0, overlay: 12 } },
            recentSearches: [],
            lastBackupPrompt: 4102444800000
        },
        localMedia: { image: null, video: null }
    });
    await expect(page.locator('.toast.is-success')).toContainText('已从备份恢复');
    await expect(page.locator('[data-bookmark-id]')).toHaveCount(1);
    await expect(page.locator('[data-bookmark-id] .index-name')).toHaveText('V2EX');
    const stored = await page.evaluate(() => window.__readMockSync());
    expect(stored.bookmarks).toHaveLength(1);
    expect(stored.settings.layout.showStatus).toBe(true);
    const raw = await page.evaluate(() => window.__readRawSync());
    expect(raw.bookmarkChunks).toBe(1);
    expect(raw).not.toHaveProperty('bookmarks.1');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('.export-data').click();
    const download = await downloadPromise;
    const exported = await readDownload(download);
    expect(exported.version).toBe('2.0');
    expect(exported.data.bookmarks).toHaveLength(1);
    expect(exported.localMedia).toEqual({ image: null, video: null });

    // What was exported imports again unchanged.
    await importFile('round-trip.json', exported);
    await expect(page.locator('.toast.is-success').last()).toContainText('已从备份恢复');
    expect((await page.evaluate(() => window.__readMockSync())).bookmarks).toEqual(stored.bookmarks);
    expect(errors).toEqual([]);
});

test('keeps the backup reminder clear of the bookmarks and lets it be dismissed', async ({ page }) => {
    const errors = await openExtension(page, { ...initialData, lastBackupPrompt: 0 });
    for (const [width, height] of [[1440, 1000], [900, 1000], [480, 720], [800, 330]]) {
        await page.setViewportSize({ width, height });
        await expect.poll(async () => {
            const box = await page.locator('.index').boundingBox();
            return box ? box.y + box.height : Infinity;
        }).toBeLessThanOrEqual(height);
        const toast = await page.locator('.backup-toast').boundingBox();
        const index = await page.locator('.index').boundingBox();
        const hero = await page.locator('.hero').boundingBox();
        const pause = await page.locator('wallpaper-badge').boundingBox();
        expect(toast).not.toBeNull();
        expect(index).not.toBeNull();
        expect(overlaps(toast, index)).toBe(false);
        expect(overlaps(toast, hero)).toBe(false);
        expect(overlaps(toast, pause)).toBe(false);
        expect(pause.y + pause.height).toBeLessThanOrEqual(height);
    }
    await page.locator('.backup-later').click();
    await expect(page.locator('backup-toast')).toBeHidden();
    expect(await page.evaluate(() => window.__readMockSync().nextBackupReminder) - Date.now()).toBeGreaterThan(86340000);
    expect(errors).toEqual([]);
});

test('closes overlays with Escape and returns focus to the opener', async ({ page }) => {
    const errors = await openExtension(page);
    const add = page.locator('.index-group[data-folder="全部"] [data-add-folder]');
    await add.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: '添加书签' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('input[name="url"]')).toBeFocused();
    // Focus stays trapped inside the dialog.
    for (let index = 0; index < 8; index += 1) await page.keyboard.press('Tab');
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(add).toBeFocused();

    await page.locator('.settings-trigger').click();
    await expect(page.locator('.settings-window')).toHaveAttribute('open');
    await page.keyboard.press('Escape');
    await expect(page.locator('.settings-window')).not.toHaveAttribute('open');
    await expect(page.locator('.settings-trigger')).toBeFocused();
    expect(errors).toEqual([]);
});

test('manages bookmarks and folders through the context menu and in-page dialogs', async ({ page }) => {
    const errors = await openExtension(page);
    page.on('dialog', () => { throw new Error('native browser dialogs must not be used'); });

    const root = page.locator('.index-group[data-folder="全部"]');
    await page.locator('[data-bookmark-id="2"]').click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'POM' }).click();
    await expect(root.locator('[data-bookmark-id]')).toHaveCount(1);
    expect((await page.evaluate(() => window.__readMockSync())).bookmarks.find((bookmark) => String(bookmark.id) === '2').folder).toBe('POM');

    await root.locator('.index-more').click();
    await page.getByRole('menuitem', { name: '新建文件夹…' }).click();
    const prompt = page.getByRole('dialog', { name: '新建文件夹' });
    await expect(prompt.locator('input')).toBeFocused();
    await prompt.locator('input').fill('阅读');
    await prompt.locator('input').press('Enter');
    await expect(page.locator('.index-group[data-folder="阅读"] .index-note')).toHaveText('拖书签到这里');

    await page.locator('.index-group[data-folder="POM"] .index-heading').click({ button: 'right' });
    await page.getByRole('menuitem', { name: '重命名…' }).click();
    const rename = page.getByRole('dialog', { name: '重命名文件夹' });
    await rename.locator('input').fill('收藏');
    await rename.locator('input').press('Enter');
    const renamed = page.locator('.index-group[data-folder="收藏"]');
    await expect(renamed.locator('.index-title')).toHaveText('收藏');
    await expect(renamed.locator('[data-bookmark-id]')).toHaveCount(2);

    await renamed.locator('[data-bookmark-id="3"]').click({ button: 'right' });
    await page.getByRole('menuitem', { name: '删除书签' }).click();
    // A destructive confirmation starts on the safe choice.
    await expect(page.getByRole('alertdialog').getByRole('button', { name: '取消' })).toBeFocused();
    await page.getByRole('alertdialog').getByRole('button', { name: '删除' }).click();
    await expect(renamed.locator('[data-bookmark-id]')).toHaveCount(1);
    expect(errors).toEqual([]);
});

test('edits a bookmark in place and gives focus back to it', async ({ page }) => {
    const errors = await openExtension(page);
    const link = page.locator('[data-bookmark-id="2"]');
    await link.focus();
    await link.dispatchEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 0, clientY: 0 });
    await expect(page.getByRole('menu')).toHaveAccessibleName('“GitHub”的操作');
    await page.getByRole('menuitem', { name: '编辑…' }).press('Enter');
    const dialog = page.getByRole('dialog', { name: '编辑书签' });
    await expect(dialog.locator('input[name="name"]')).toBeFocused();
    await dialog.locator('input[name="name"]').fill('GitHub 主页');
    await dialog.getByRole('button', { name: '保存' }).click();
    await expect(page.locator('dialog.bookmark-dialog')).toHaveCount(0);
    // Saved over the same bookmark: no second copy.
    const stored = await page.evaluate(() => window.__readMockSync());
    expect(stored.bookmarks).toHaveLength(3);
    expect(stored.bookmarks.find((bookmark) => String(bookmark.id) === '2').name).toBe('GitHub 主页');
    await expect(page.locator('[data-bookmark-id="2"] .index-name')).toHaveText('GitHub 主页');
    // The index was redrawn while the dialog was open; focus still lands on the bookmark.
    await expect(page.locator('[data-bookmark-id="2"]')).toBeFocused();

    // Tab leaves a menu instead of cycling inside it.
    await page.locator('[data-bookmark-id="2"]').dispatchEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 0, clientY: 0 });
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('.context-menu:popover-open')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('searches straight from the home field', async ({ page }) => {
    const errors = await openExtension(page, { ...initialData, recentSearches: ['二次元壁纸', 'typescript'] });
    await page.keyboard.press('/');
    const input = page.locator('.search-field input');
    await expect(input).toBeFocused();
    // No separate window: the suggestions hang under the field itself.
    await expect(page.locator('dialog.modal')).toHaveCount(0);
    const results = page.locator('.search-results');
    await expect(results).toBeVisible();
    const fieldBox = await page.locator('.search-field').boundingBox();
    await expect.poll(async () => (await results.boundingBox()).x).toBeCloseTo(fieldBox.x, 0);
    expect((await results.boundingBox()).y).toBeGreaterThan(fieldBox.y + fieldBox.height);
    await expect(page.locator('.search-row', { hasText: '二次元壁纸' })).toHaveCount(1);

    await input.fill('git');
    const first = page.locator('.search-row').first();
    await expect(first).toContainText('GitHub');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.ghost-rest')).toHaveText('hub.com');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.search-row').nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.search-row').nth(1)).toContainText('在 Google 中搜索');
    await page.keyboard.press('Tab');
    await expect(page.locator('.search-engine')).toHaveText('Bing');
    await expect(page.locator('.search-row').nth(1)).toContainText('在 Bing 中搜索');
    await expect(input).toBeFocused();

    // Accepting the completion keeps GitHub chosen, even though the full host also reads as an address.
    await input.fill('git');
    await expect(page.locator('.ghost-rest')).toHaveText('hub.com');
    await page.keyboard.press('ArrowRight');
    await expect(input).toHaveValue('github.com');
    await expect(page.locator('.search-row[aria-selected="true"]')).toContainText('GitHub');
    await expect(page.locator('.search-row[aria-selected="true"] small')).not.toContainText('https://');

    // A framework or file name is a search, not a made-up address.
    await input.fill('Vue.js');
    await expect(page.locator('.search-heading').first()).not.toHaveText('网址');

    await input.fill('youtube.com');
    await expect(page.locator('.search-row').first()).toContainText('youtube.com');
    await expect(page.locator('.search-heading').first()).toHaveText('网址');
    // Local servers and IP addresses are addresses too, opened over plain http.
    await input.fill('localhost:3000');
    await expect(page.locator('.search-row').first()).toContainText('http://localhost:3000/');
    await input.fill('192.168.1.1:8080');
    await expect(page.locator('.search-heading').first()).toHaveText('网址');
    await expect(page.locator('.search-row').first()).toContainText('http://192.168.1.1:8080/');

    // ⌘/Ctrl+Enter on a web search opens it in a new tab and keeps this page.
    await input.fill('liquid glass');
    await page.locator('.search-row', { hasText: '在 Bing 中搜索' }).click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] });
    await expect.poll(() => page.evaluate(() => window.__readOpenedTabs())).toEqual([{ url: 'https://www.bing.com/search?q=liquid%20glass', active: false }]);
    await expect(page).toHaveURL(/\/newtab\.html$/);
    await page.keyboard.press('/');

    await input.fill('');
    const recent = page.locator('.search-row', { hasText: '二次元壁纸' });
    await recent.hover();
    await recent.locator('.row-remove').click();
    await expect(page.locator('.search-row', { hasText: '二次元壁纸' })).toHaveCount(0);
    expect((await page.evaluate(() => window.__readMockSync())).recentSearches).toEqual(['liquid glass', 'typescript']);
    expect((await page.evaluate(() => window.__readMockSync())).settings.layout.searchEngine).toBe('google');

    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K');
    await expect(input).not.toBeFocused();
    await expect(results).toBeHidden();
    await page.locator('.search-field').click();
    await expect(input).toBeFocused();
    await input.fill('abc');
    await page.keyboard.press('Escape');
    await expect(input).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(input).not.toBeFocused();
    expect(errors).toEqual([]);
});

test('summons a hidden search field with the shortcut', async ({ page }) => {
    const seed = structuredClone(initialData);
    seed.settings.layout = { ...seed.settings.layout, showSearch: false };
    const errors = await openExtension(page, seed);
    await expect(page.locator('search-box')).toBeHidden();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K');
    await expect(page.locator('.search-field input')).toBeFocused();
    await page.mouse.click(720, 500);
    await expect(page.locator('search-box')).toBeHidden();
    expect(errors).toEqual([]);
});

/** A trackpad pinch: Chrome reports it as wheel events with ctrl held. */
async function pinch(page, steps, deltaY) {
    await page.keyboard.down('Control');
    for (let index = 0; index < steps; index += 1) {
        await page.mouse.wheel(0, deltaY);
        await page.waitForTimeout(16);
    }
    await page.keyboard.up('Control');
}

const zoomOf = (page) => page.locator('wallpaper-surface').evaluate((element) => Number(element.dataset.zoom ?? 1));

const mediaRect = (page) => page.locator('.wallpaper-media').evaluate((media) => media.getBoundingClientRect().toJSON());
const savedFraming = (page) => page.evaluate(() => window.__readMockLocal().wallpaper.framing);

test('reframes the wallpaper in place and keeps the framing', async ({ page }) => {
    const errors = await openExtension(page);
    // Text colour follows the wallpaper, so the pale backdrop can switch it.
    await openSettings(page);
    await page.locator('[data-segment="theme"] [data-value="auto"]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).toHaveClass(/theme-dark/);
    await page.mouse.move(900, 450);

    // A pinch scales the wallpaper around the pointer; the home screen and its dimming stay, and Chrome's page zoom stays out.
    await pinch(page, 20, -6);
    expect(await zoomOf(page)).toBeGreaterThan(1.5);
    expect(await page.evaluate(() => visualViewport.scale)).toBe(1);
    await expect(page.locator('.top-bar')).toHaveCSS('opacity', '1');
    await expect(page.locator('.index')).toBeVisible();
    expect(await page.locator('.wallpaper-media').evaluate((media) => getComputedStyle(media, '::after').backgroundColor)).toBe('rgba(8, 8, 24, 0.12)');
    const anchored = await page.locator('.wallpaper-media').evaluate((media) => {
        const matrix = new DOMMatrix(getComputedStyle(media).transform);
        return {
            x: (900 - media.offsetLeft - matrix.m41) / matrix.a + media.offsetLeft,
            y: (450 - media.offsetTop - matrix.m42) / matrix.a + media.offsetTop
        };
    });
    expect(anchored.x).toBeCloseTo(900, -1);
    expect(anchored.y).toBeCloseTo(450, -1);

    // Past the limit it stretches a little, then springs back to 5×.
    await pinch(page, 60, -12);
    const stretched = await zoomOf(page);
    expect(stretched).toBeGreaterThan(5);
    expect(stretched).toBeLessThan(6.8);
    await expect.poll(() => zoomOf(page)).toBe(5);

    // Two-finger scrolling over an empty part of the screen moves the picture, up to its edge (past the blur margin).
    // Far enough to reach the edge at any device pixel ratio; the rest is absorbed by the rubber band.
    await page.mouse.wheel(-6000, 0);
    await page.mouse.wheel(-6000, 0);
    await expect.poll(async () => Math.round((await mediaRect(page)).left)).toBe(-10);
    await expect(page.locator('wallpaper-surface')).not.toHaveClass(/is-framing/);
    // Over the bookmarks it scrolls them as before and leaves the wallpaper alone.
    const before = await mediaRect(page);
    await page.locator('.index').hover();
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(400);
    expect(await mediaRect(page)).toEqual(before);

    // The settled framing is saved, and a new tab (here a reload) shows the same part of the picture.
    await expect.poll(async () => (await savedFraming(page)).scale).toBe(5);
    expect((await savedFraming(page)).x).toBeCloseTo(0.1, 1);
    await page.reload();
    await expect.poll(() => zoomOf(page)).toBe(5);
    await expect.poll(async () => Math.round((await mediaRect(page)).left)).toBe(-10);

    // Pinching out goes down to the whole picture, nothing cropped, on a pale backdrop, with the home screen still there.
    await page.mouse.move(900, 450);
    await pinch(page, 80, 12);
    await expect.poll(() => zoomOf(page)).toBeLessThan(1);
    await expect.poll(async () => {
        const rect = await mediaRect(page);
        return rect.left >= -1 && rect.top >= -1 && rect.right <= 1441 && rect.bottom <= 1001 && (Math.abs(rect.width - 1440) < 2 || Math.abs(rect.height - 1000) < 2);
    }).toBe(true);
    await expect(page.locator('.top-bar')).toHaveCSS('opacity', '1');
    expect(await page.locator('wallpaper-surface').evaluate((element) => element.style.getPropertyValue('--wallpaper-backdrop'))).toContain('oklch(0.9');

    // In a narrow window the whole picture leaves most of the text on the pale backdrop, so automatic text turns dark.
    await page.setViewportSize({ width: 800, height: 1000 });
    await page.mouse.move(400, 450);
    await pinch(page, 40, 12);
    await expect(page.locator('body')).toHaveClass(/theme-light/);

    // Double-clicking an empty part of the screen returns to the default framing, saved too.
    await page.mouse.dblclick(400, 450);
    await expect.poll(() => zoomOf(page)).toBe(1);
    await expect.poll(() => savedFraming(page)).toEqual({ scale: 1, x: 0.5, y: 0.5 });
    await expect(page.locator('body')).toHaveClass(/theme-dark/);

    // With settings open a pinch leaves the wallpaper alone.
    await page.locator('.settings-trigger').click();
    await expect(page.locator('.settings-window')).toHaveAttribute('open');
    await pinch(page, 10, -6);
    expect(await zoomOf(page)).toBe(1);
    expect(errors).toEqual([]);
});

test('resets the framing from settings, and a mouse drag leaves the wallpaper alone', async ({ page }) => {
    const errors = await openExtension(page);
    // At the default framing the picture is wider than the window, yet a mouse drag on an empty spot must not move it.
    const resting = await mediaRect(page);
    await page.mouse.move(900, 450);
    await page.mouse.down();
    await page.mouse.move(820, 380, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect(await mediaRect(page)).toEqual(resting);

    // A two-finger scroll that drifts a little downwards still moves the picture sideways every step,
    // and the axis with no slack does not stretch.
    // Native wheel units vary with the display scale. Dispatch 72 CSS pixels exactly.
    await page.evaluate(() => {
        const target = document.elementFromPoint(820, 380);
        for (let step = 0; step < 12; step += 1) {
            target.dispatchEvent(new WheelEvent('wheel', { deltaX: 6, deltaY: 2, bubbles: true, cancelable: true }));
        }
    });
    await expect.poll(async () => Math.round(resting.left - (await mediaRect(page)).left)).toBe(72);
    expect((await mediaRect(page)).top).toBeCloseTo(resting.top, 0);

    await pinch(page, 20, -6);
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(1.5);
    await expect.poll(async () => (await savedFraming(page))?.scale ?? 1).toBeGreaterThan(1.5);

    // The settings window offers a reset while the framing is not the default.
    await openSettings(page, 'wallpaper');
    const reset = page.locator('.reset-framing');
    await expect(reset).toBeVisible();
    await reset.click();
    await expect.poll(() => zoomOf(page)).toBe(1);
    await expect.poll(() => savedFraming(page)).toEqual({ scale: 1, x: 0.5, y: 0.5 });
    await expect(reset).toBeHidden();
    expect(errors).toEqual([]);
});

test('fades to the clock alone when idle', async ({ page }) => {
    const seed = structuredClone(initialData);
    seed.settings.wallpaper.idleHide = true;
    // A fake clock keeps stray input on the headed window from restarting a real 8-second wait.
    await page.clock.install();
    const errors = await openExtension(page, seed);
    await page.mouse.move(10, 10);
    await page.clock.runFor(8500);
    await expect(page.locator('body')).toHaveClass(/is-idle/);
    // Each piece fades on itself, so no ancestor below full opacity cuts the glass off from its blur.
    await expect(page.locator('bookmark-index')).toHaveCSS('opacity', '0');
    await expect(page.locator('.search-field')).toHaveCSS('opacity', '0');
    await expect(page.locator('.home-footer')).toHaveCSS('opacity', '1');
    await expect(page.locator('dashboard-header')).toHaveCSS('opacity', '0.85');
    expect(await page.locator('.settings-trigger').evaluate(button => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    })).toBe(false);
    await expect.poll(() => page.locator('.home-footer').evaluate(el => getComputedStyle(el, '::before').opacity)).toBe('0');
    await page.mouse.move(200, 200);
    await expect(page.locator('body')).not.toHaveClass(/is-idle/);
    await expect(page.locator('.search-field')).toHaveCSS('opacity', '1');
    expect(errors).toEqual([]);
});

test('keeps history out of every view when frequent sites are turned off', async ({ page }) => {
    const seed = structuredClone(initialData);
    seed.settings.layout = { ...seed.settings.layout, showRecent: false };
    const errors = await openExtension(page, seed);
    await expect(page.locator('.index-group.is-recent')).toHaveCount(0);
    await page.keyboard.press('/');
    await expect(page.locator('.search-field input')).toBeFocused();
    await page.locator('.search-field input').fill('youtube');
    await expect(page.locator('.search-heading', { hasText: '常访问' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    await openSettings(page, 'widgets');
    await page.locator('input[data-toggle="showRecent"]').check();
    await expect(page.locator('.index-group.is-recent .index-link')).toHaveCount(2);
    expect((await page.evaluate(() => window.__readMockSync())).settings.layout.showRecent).toBe(true);
    expect(errors).toEqual([]);
});

test('keeps simultaneous edits across two pages and refreshes focused suggestions', async ({ page }) => {
    const errors = await openExtension(page);
    const second = await page.context().newPage();
    await openExtension(second);
    const add = async (tab, host) => {
        await tab.locator('[data-folder="全部"] [data-add-folder]').click();
        await tab.locator('.bookmark-dialog input[name="url"]').fill(host);
    };
    await Promise.all([add(page, 'first.test'), add(second, 'second.test')]);
    await Promise.all([page, second].map(tab => tab.locator('.bookmark-dialog button[type=submit]').click()));
    for (const tab of [page, second]) await expect(tab.locator('[data-bookmark-id]')).toHaveCount(5);
    const persisted = await page.evaluate(() => window.__readMockSync().bookmarks.map(item => item.url));
    expect(persisted).toContain('https://first.test/');
    expect(persisted).toContain('https://second.test/');
    const field = page.locator('.search-field input');
    await field.fill('git');
    const github = page.locator('.search-row', { hasText: 'GitHub' });
    await expect(github).toBeVisible();
    await second.locator('[data-bookmark-id="2"]').click({ button: 'right' });
    await second.getByRole('menuitem', { name: '删除书签' }).click();
    await second.getByRole('alertdialog').getByRole('button', { name: '删除' }).click();
    await expect(github).toHaveCount(0);
    await expect(field).toBeFocused();
    await second.close();
    const third = await page.context().newPage();
    await installChromeMock(third);
    await third.goto('/newtab.html');
    await expect(third.locator('[data-bookmark-id]')).toHaveCount(4);
    await third.close();
    expect(errors).toEqual([]);
});

test('rolls back refused privacy, radio and wallpaper changes', async ({ page }) => {
    const errors = await openExtension(page);
    await openSettings(page, 'widgets');
    await page.evaluate(() => {
        chrome.storage.sync.set = chrome.storage.local.set = async () => { throw Error('写入被拒绝'); };
    });
    const privacy = page.locator('input[data-toggle="saveSearches"]');
    await privacy.click();
    await expect(page.locator('.toast.is-error').last()).toContainText('写入被拒绝');
    await expect(privacy).toBeChecked();
    await page.locator('#settings-tab-appearance').click();
    await page.locator('[data-segment="theme"] [data-value="dark"]').click();
    await expect(page.locator('[data-segment="theme"] input[value="auto"]')).toBeChecked();
    await page.locator('#settings-tab-wallpaper').click();
    const slider = page.locator('input[name="overlay"]');
    await slider.press('ArrowRight');
    await expect(slider).toHaveValue('12');
    await expect(page.locator('wallpaper-surface')).toHaveCSS('--wallpaper-overlay', '0.12');
    expect(await page.evaluate(() => window.__readMockLocal().wallpaper.overlay)).toBe(12);
    expect(errors).toEqual([]);
});

test('uses local favicon in edit, removes cleared sites and keeps failed tab input', async ({ page }) => {
    const seed = structuredClone(initialData);
    seed.bookmarks[0].icon = 'https://www.google.com/s2/favicons?domain=private.test';
    const leaked = [];
    page.on('request', req => { if (req.url().includes('/s2/favicons')) leaked.push(req.url()); });
    const errors = await openExtension(page, seed);
    await page.locator('[data-bookmark-id="1"]').click({ button: 'right' });
    await page.getByRole('menuitem', { name: '编辑…' }).click();
    await expect(page.locator('.url-preview')).toHaveAttribute('src', /icon-48.png/);
    await page.keyboard.press('Escape');
    expect(leaked).toEqual([]);
    const field = page.locator('.search-field input');
    await field.fill('youtube');
    await expect(page.locator('#search-group-site')).toBeVisible();
    await page.evaluate(() => window.__clearHistory());
    await expect(page.locator('#search-group-site')).toHaveCount(0);
    await expect(page.locator('[data-recent-index]')).toHaveCount(0);
    await field.fill('[::1]:5173');
    await field.press('Control+Enter');
    await expect.poll(() => page.evaluate(() => window.__readOpenedTabs())).toEqual([{ url: 'http://[::1]:5173/', active: false }]);
    expect(await page.evaluate(() => window.__readMockSync().recentSearches)).toEqual(seed.recentSearches);
    await page.evaluate(() => { chrome.tabs.create = async () => { throw Error('新标签创建失败'); }; });
    await field.fill('nas.local?key=123');
    await field.press('Control+Enter');
    await expect(page.locator('.toast.is-error')).toContainText('新标签创建失败');
    await expect(field).toHaveValue('nas.local?key=123');
    await expect(field).toBeFocused();
    expect(errors).toEqual([]);
});

test('keeps long menus reachable, scroll stable, and clears filtered settings on Escape', async ({ page }) => {
    const seed = structuredClone(initialData);
    seed.folders.push(...Array.from({ length: 45 }, (_, i) => '分类' + i));
    await page.setViewportSize({ width: 740, height: 600 });
    const errors = await openExtension(page, seed);
    await page.locator('[data-bookmark-id="2"]').click({ button: 'right' });
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await page.keyboard.press('End');
    const last = menu.getByRole('menuitem').last();
    await expect(last).toBeFocused();
    const rect = await last.boundingBox();
    expect(rect.y + rect.height).toBeLessThanOrEqual(600);
    await page.keyboard.press('Tab');
    await expect(page.locator('.context-menu:popover-open')).toHaveCount(0);
    const index = page.locator('.index');
    await index.evaluate(el => { el.scrollLeft = 1540; });
    await openSettings(page);
    await expect(page.locator('.settings-nav')).toHaveAttribute('aria-orientation', 'horizontal');
    await page.locator('#settings-tab-appearance').press('ArrowRight');
    await expect(page.locator('#settings-tab-widgets')).toBeFocused();
    await page.locator('input[data-toggle="saveSearches"]').click();
    const filter = page.locator('.settings-search input');
    await filter.fill('壁纸');
    await filter.press('Tab');
    await page.keyboard.press('Escape');
    await expect(filter).toHaveValue('');
    await expect(filter).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.settings-window')).toBeHidden();
    expect(await index.evaluate(el => el.scrollLeft)).toBe(1540);
    expect(errors).toEqual([]);
});

test('renders the initial tone, respects battery pause and fits the full scene', async ({ page }) => {
    const seed = structuredClone(initialData);
    seed.settings.wallpaper.framing = { scale: 0.5, x: 0.5, y: 0.5 };
    await page.setViewportSize({ width: 800, height: 1000 });
    const errors = await openExtension(page, seed);
    await expect(page.locator('body')).toHaveClass(/theme-light/);
    const pause = page.locator('.wallpaper-pause');
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await expect(pause).toHaveAttribute('disabled');
    await page.evaluate(async () => {
        const battery = await navigator.getBattery();
        battery.charging = true;
        battery.dispatchEvent(new Event('chargingchange'));
    });
    await expect(pause).toHaveAttribute('aria-pressed', 'false');
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.mouse.move(820, 440);
    await pinch(page, 15, 12);
    await expect(page.locator('wallpaper-surface')).not.toHaveClass(/is-framing/);
    await expect.poll(async () => (await mediaRect(page)).width).toBeCloseTo(1440, 0);
    expect((await mediaRect(page)).height).toBeCloseTo(900, 0);
    expect(errors).toEqual([]);
});

test('defers GPU and filter creation while disabled, then enables both', async ({ page }) => {
    const seed = structuredClone(initialData);
    seed.settings.appearance.hdrHighlights = false;
    seed.settings.appearance.reduceTransparency = true;
    await emulateHdrScreen(page);
    await page.addInitScript(() => {
        window.__gpuRequests = 0;
        Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => {
            window.__gpuRequests++;
            return null;
        } } });
    });
    const errors = await openExtension(page, seed);
    await openSettings(page);
    expect(await page.evaluate(() => window.__gpuRequests)).toBe(0);
    await expect(page.locator('.glass-filters filter')).toHaveCount(0);
    await page.locator('input[data-toggle="hdrHighlights"]').check();
    // Glass highlights stay deferred while reduced transparency disables glass surfaces.
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => window.__gpuRequests)).toBe(0);
    await page.locator('input[data-toggle="reduceTransparency"]').uncheck();
    await expect.poll(() => page.evaluate(() => window.__gpuRequests)).toBe(1);
    await expect.poll(() => page.locator('.glass-filters filter').count()).toBeGreaterThan(0);
    await page.locator('input[data-toggle="reduceTransparency"]').check();
    await expect(page.locator('.glass-filters filter')).toHaveCount(0);
    expect(errors).toEqual([]);
});

async function exportJson(page, selector) {
    const download = page.waitForEvent('download');
    await page.locator(selector).click();
    return readDownload(await download);
}

async function chooseBackup(page, backup) {
    await page.locator('.import-data input').setInputFiles({
        name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup))
    });
}

test('round trips video bytes and framing, releases preview and preserves media on data-only restore', async ({ page }) => {
    const video = fs.readFileSync(require.resolve('../fixtures/wallpaper.webm')).toString('base64');
    const errors = await openExtension(page);
    await openSettings(page, 'wallpaper');
    await page.locator('.upload-wallpaper input').setInputFiles({
        name: 'test.webm', mimeType: 'video/webm', buffer: Buffer.from(video, 'base64')
    });
    await expect(page.locator('.wallpaper-media video')).toBeVisible();
    await expect(page.locator('.wallpaper-preview-media video')).toHaveCount(1);
    expect(await page.locator('.wallpaper-preview-media video').evaluate(el => el.paused)).toBe(true);
    await page.evaluate(() => chrome.storage.local.set({ wallpaper: {
        ...window.__readMockLocal().wallpaper, blur: 8, framing: { scale: 2, x: 0.4, y: 0.5 }
    } }));
    await page.locator('#settings-tab-data').click();
    await expect(page.locator('.wallpaper-preview-media video')).toHaveCount(0);
    const full = await exportJson(page, '.export-data');
    expect(full.localMedia.video).toBe('data:video/webm;base64,' + video);
    expect(full.data.settings.wallpaper.framing).toEqual({ scale: 2, x: 0.4, y: 0.5 });
    const small = await exportJson(page, '.export-small');
    expect(small).not.toHaveProperty('localMedia');
    expect(small.data.lastBackupPrompt).toBe(0);
    await page.locator('#settings-tab-wallpaper').click();
    await page.locator('.reset-wallpaper').click();
    await expect(page.locator('.wallpaper-media .scene')).toBeVisible();
    await page.locator('#settings-tab-data').click();
    for (const backup of [full, small]) {
        await chooseBackup(page, backup);
        await page.getByRole('alertdialog').getByRole('button', { name: '恢复' }).click();
        await expect.poll(() => page.locator('.toast.is-success').count()).toBeGreaterThan(0);
        await expect(page.locator('.wallpaper-media video')).toBeVisible();
        const actual = await exportJson(page, '.export-data');
        expect(actual.localMedia).toEqual(full.localMedia);
        expect(actual.data.settings.wallpaper.framing).toEqual(full.data.settings.wallpaper.framing);
        expect(actual.data.settings.wallpaper.blur).toBe(8);
    }
    await page.reload();
    await expect(page.locator('.wallpaper-media video')).toBeVisible();
    expect(errors).toEqual([]);
});

test('rejects damaged backups and restores previous pixels, bytes and bookmarks after a late sync failure', async ({ page }) => {
    const errors = await openExtension(page);
    await openSettings(page, 'wallpaper');
    await page.locator('.upload-wallpaper input').setInputFiles({
        name: 'original.png', mimeType: 'image/png', buffer: Buffer.from(PIXEL_PNG, 'base64')
    });
    const media = page.locator('.wallpaper-media');
    await expect(media).toHaveCSS('background-image', /blob:/);
    await page.locator('#settings-tab-data').click();
    const original = await exportJson(page, '.export-data');
    const bad = structuredClone(original);
    bad.localMedia.image = 'data:image/png;base64,YQ==';
    await chooseBackup(page, bad);
    await expect(page.locator('.toast.is-error').last()).toContainText('无法解码');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await chooseBackup(page, { version: '2.0', data: {} });
    await expect(page.locator('.toast.is-error').last()).toContainText('书签列表');
    await page.evaluate(() => { chrome.storage.sync.set = async () => { throw Error('模拟同步失败'); }; });
    await chooseBackup(page, {
        version: '2.0', data: { bookmarks: [] }, localMedia: { image: null, video: null }
    });
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('3 个书签将替换为 0 个');
    await expect(dialog.getByRole('button', { name: '取消' })).toBeFocused();
    await dialog.getByRole('button', { name: '恢复' }).click();
    await expect(page.locator('.toast.is-error').last()).toContainText('模拟同步失败');
    await expect(page.locator('.toast.is-success')).toHaveCount(0);
    await page.reload();
    await expect(media).toHaveCSS('background-image', /blob:/);
    await openSettings(page, 'data');
    const after = await exportJson(page, '.export-data');
    expect(after.data.bookmarks).toEqual(original.data.bookmarks);
    expect(after.data.settings.wallpaper).toEqual(original.data.settings.wallpaper);
    expect(after.localMedia.image).toBe('data:image/png;base64,' + PIXEL_PNG);
    expect(errors).toEqual([]);
});

test('discards late image decoding after switching back to the scene', async ({ page }) => {
    const errors = await openExtension(page);
    await openSettings(page, 'wallpaper');
    await page.evaluate(() => {
        const decode = HTMLImageElement.prototype.decode;
        let count = 0;
        HTMLImageElement.prototype.decode = async function () {
            await decode.call(this);
            if (this.src.startsWith('blob:') && ++count === 2) {
                await new Promise(resolve => { window.__releaseImage = resolve; });
                window.__decoded = true;
            }
        };
    });
    await page.locator('.upload-wallpaper input').setInputFiles({
        name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(PIXEL_PNG, 'base64')
    });
    await expect.poll(() => page.evaluate(() => Boolean(window.__releaseImage))).toBe(true);
    await page.locator('.reset-wallpaper').click();
    await expect.poll(() => page.evaluate(() => window.__readMockLocal().wallpaper.type)).toBe('gradient');
    await expect(page.locator('.wallpaper-name')).toHaveText('Twilight Bay');
    await page.evaluate(() => window.__releaseImage());
    await expect.poll(() => page.evaluate(() => window.__decoded)).toBe(true);
    await expect(page.locator('.wallpaper-media .scene')).toBeVisible();
    await expect(page.locator('.wallpaper-media')).toHaveCSS('background-image', 'none');
    expect(errors).toEqual([]);
});

test('keeps dotted bookmark names, solid hover in reduced transparency, media reset refresh and summoned search hiding', async ({ page }) => {
    const seed = structuredClone(initialData);
    seed.bookmarks.push({ id: 4, name: 'Next.js', url: 'https://github.com/vercel/next.js', icon: '', folder: '全部', order: 2 });
    const errors = await openExtension(page, seed);

    // B1: dotted names such as Next.js are preserved rather than replaced by the host brand.
    await expect(page.locator('[data-bookmark-id="4"] .index-name')).toHaveText('Next.js');

    // B10: Cmd+/ or Ctrl+/ does not hijack focus to the search box.
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+/' : 'Control+/');
    await expect(page.locator('.search-field input')).not.toBeFocused();

    // B2: tinted + reduceTransparency keeps solid opaque hover background.
    await openSettings(page, 'appearance');
    await page.locator('[data-segment="glass"] [data-value="tinted"]').click();
    await page.locator('input[data-toggle="reduceTransparency"]').check();
    await page.keyboard.press('Escape');
    const settingsBtn = page.locator('.settings-trigger');
    await expect(settingsBtn).toHaveCSS('background-color', 'rgb(40, 40, 46)');
    await settingsBtn.hover();
    // Hover stays opaque, one step lighter, so the button still answers the pointer.
    await expect.poll(() => settingsBtn.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe('rgb(40, 40, 46)');
    expect(await settingsBtn.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toMatch(/rgba|\/ 0\./);

    // I4: settings search matches visible text inside the wallpaper card as well as data-search keywords.
    await openSettings(page, 'appearance');
    await page.locator('.settings-search input').fill('Twilight Bay');
    await expect(page.locator('.wallpaper-card')).toBeVisible();
    await page.keyboard.press('Escape');

    // B3: resetting while wallpaper is already gradient still clears stale local media usage and recover buttons.
    await page.evaluate(async (encoded) => {
        const db = await new Promise((resolve, reject) => {
            const req = indexedDB.open('infinity-wallpaper', 1);
            req.onupgradeneeded = () => {
                if (!req.result.objectStoreNames.contains('wallpapers')) req.result.createObjectStore('wallpapers');
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        const bytes = Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0));
        await new Promise((resolve, reject) => {
            const tx = db.transaction('wallpapers', 'readwrite');
            tx.objectStore('wallpapers').put(new Blob([bytes], { type: 'image/png' }), 'image');
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    }, PIXEL_PNG);
    await page.locator('#settings-tab-data').click();
    await expect(page.locator('[data-recover="image"]')).toBeVisible();
    await page.locator('.reset-data').click();
    await page.getByRole('alertdialog').getByRole('button', { name: '清空' }).click();
    await expect(page.locator('[data-recover="image"]')).toBeHidden();
    await expect(page.locator('.media-usage')).toHaveText('无');

    // B9: summoned search box hides cleanly after showSearch is toggled on and back off.
    await page.locator('#settings-tab-widgets').click();
    await page.locator('input[data-toggle="showSearch"]').uncheck();
    await expect(page.locator('search-box')).toBeHidden();
    await page.keyboard.press('Escape');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K');
    await page.locator('.search-field input').fill('draft');
    await page.mouse.click(720, 500);
    await openSettings(page, 'widgets');
    await page.locator('input[data-toggle="showSearch"]').check();
    await expect(page.locator('search-box')).toBeVisible();
    await page.locator('input[data-toggle="showSearch"]').uncheck();
    await expect(page.locator('search-box')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.locator('search-box')).toBeHidden();

    // I3: keyboard context menu on a recent site restores focus after closing the dialog.
    const recentLink = page.locator('[data-recent-index="0"]');
    await recentLink.focus();
    await recentLink.dispatchEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 0, clientY: 0 });
    await page.getByRole('menuitem', { name: '添加到书签' }).press('Enter');
    await expect(page.getByRole('dialog', { name: '添加书签' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(recentLink).toBeFocused();
    expect(errors).toEqual([]);
});
