const { test, expect, chromium } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

test('loads the unpacked manifest, local favicon, storage echoes and background tab', async () => {
    const root = fs.realpathSync(path.resolve(__dirname, '../..'));
    // Chromium derives an unpacked extension's ID from the absolute path when no key is supplied.
    const digest = crypto.createHash('sha256').update(root, process.platform === 'win32' ? 'utf16le' : 'utf8').digest('hex');
    const id = digest.slice(0, 32).replace(/./g, hex => String.fromCharCode(97 + parseInt(hex, 16)));
    const context = await chromium.launchPersistentContext('', {
        channel: 'chromium',
        headless: true,
        args: ['--disable-extensions-except=' + root, '--load-extension=' + root]
    });
    try {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
        await page.goto('chrome-extension://' + id + '/newtab.html');
        await expect(page.locator('.index-first')).toBeVisible();
        expect(await page.evaluate(() => chrome.runtime.id)).toBe(id);
        expect(await page.evaluate(() => chrome.runtime.getManifest().chrome_url_overrides.newtab)).toBe('newtab.html');
        await page.evaluate(async () => {
            window.violations = [];
            document.addEventListener('securitypolicyviolation', event => window.violations.push(event.violatedDirective));
            await chrome.storage.sync.set({
                bookmarkChunks: 1, 'bookmarks.0': [{ id: 1, url: 'https://example.test/', name: 'Example', folder: '全部', order: 0 }],
                lastBackupPrompt: Date.now()
            });
        });
        const link = page.locator('[data-bookmark-id="1"]');
        await expect(link).toBeVisible();
        await expect.poll(() => link.locator('img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
        expect(await link.locator('img').evaluate(img => img.currentSrc)).toContain('chrome-extension://' + id + '/_favicon/');
        await page.evaluate(async () => {
            const { wallpaper } = await chrome.storage.local.get('wallpaper');
            await chrome.storage.local.set({ wallpaper: { ...wallpaper, overlay: 33 } });
        });
        await expect(page.locator('wallpaper-surface')).toHaveCSS('--wallpaper-overlay', '0.33');
        await page.bringToFront();
        const active = () => page.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id);
        const before = await active();
        const field = page.locator('.search-field input');
        await field.fill('chrome-extension://' + id + '/newtab.html');
        const opened = context.waitForEvent('page');
        await field.press('Control+Enter');
        const other = await opened;
        await expect(other.locator('[data-bookmark-id="1"]')).toBeVisible();
        expect(await active()).toBe(before);

        // Exercise Web Locks and real chrome.storage.onChanged with two extension pages.
        const tabs = [page, other];
        await Promise.all(tabs.map((tab, i) => tab.evaluate(index => {
            document.querySelector('[data-folder="全部"] [data-add-folder]').click();
            const form = document.querySelector('.bookmark-dialog form');
            form.elements.namedItem('url').value = 'https://concurrent-' + index + '.test/';
            form.requestSubmit();
        }, i)));
        for (const tab of tabs) await expect(tab.locator('[data-bookmark-id]')).toHaveCount(3);
        const saved = await page.evaluate(() => chrome.storage.sync.get(null));
        expect(saved['bookmarks.0'].map(row => row.url).sort()).toEqual([
            'https://concurrent-0.test/', 'https://concurrent-1.test/', 'https://example.test/'
        ]);
        expect(await page.evaluate(() => window.violations)).toEqual([]);
        await other.close();

        // Temporarily lose a real chunk, reopen, then deliver it again.
        await page.evaluate(() => chrome.storage.sync.remove('bookmarks.0'));
        await expect(page.locator('.app-notice').last()).toContainText('同步尚不完整');
        await page.reload();
        await expect(page.locator('[data-bookmark-id]')).toHaveCount(3);
        await expect(page.locator('.app-notice').last()).toContainText('同步尚不完整');
        await page.evaluate(chunk => chrome.storage.sync.set({ 'bookmarks.0': chunk }), saved['bookmarks.0']);
        await page.reload();
        await expect(page.locator('[data-bookmark-id]')).toHaveCount(3);
        await expect(page.locator('.app-notice')).toHaveCount(0);
        expect(errors).toEqual([]);
    } finally {
        await context.close();
    }
});
