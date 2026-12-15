import {
    DEFAULT_SETTINGS,
    MAX_INLINE_ICON_LENGTH,
    MAX_URL_LENGTH,
    finiteNumber,
    isRecord,
    normalizeFolders,
    normalizeRecentSearches,
    renumberFolders,
    sanitizeBookmarks,
    sanitizeSettings
} from './backup';
import {
    decodeBookmarks,
    encodeBookmarks,
    staleBookmarkKeys,
    checkFolders
} from './bookmark-storage';
import { localSet, onStorageChanged, storageClear, storageGet, storageRemove, storageSet } from './storage';
import { mediaStore, type MediaSnapshot } from './media-store';
import { changeMedia, exclusive } from './coordinator';
import type { AppSettings, AppState, Bookmark, SettingsSection, WallpaperSettings } from './types';
import { ROOT_FOLDER, cleanText, compareBookmarks, isManagedFavicon, normalizeUrl, sanitizeRemoteUrl } from './utils';

export type StoreChangeKey = keyof AppState | `settings.${SettingsSection}`;
const ALL_CHANGES: StoreChangeKey[] = [
    'bookmarks',
    'folders',
    'recentSearches',
    'lastBackupPrompt',
    'nextBackupReminder',
    'settings.appearance',
    'settings.wallpaper',
    'settings.layout'
];

function initialState(): AppState {
    return {
        bookmarks: [],
        folders: [ROOT_FOLDER],
        settings: structuredClone(DEFAULT_SETTINGS),
        recentSearches: [],
        lastBackupPrompt: 0
    };
}

/** Whether this device holds the picture or video a wallpaper setting points at. */
type MediaCheck = (kind: 'image' | 'video') => Promise<boolean>;

const hasStoredMedia: MediaCheck = async (kind) => Boolean(await mediaStore.get(kind));

type Stored = Record<string, unknown>;
const missingFolder = () => new Error('目标文件夹已被删除或重命名，请重新选择');
const checkName = (name: string) => {
    if (name === '书签' || name === ROOT_FOLDER) throw new Error('“书签”和“全部”是保留名称，请换一个名称');
};

export class AppStore extends EventTarget {
    constructor(private readonly hasMedia: MediaCheck = hasStoredMedia) {
        super();
    }

    private stateValue = initialState();
    private initialized: Promise<void> | null = null;
    private listening = false;
    private reloadQueued = false;
    private reloadSync = false;
    private retryTimer?: ReturnType<typeof setTimeout>;
    private retryCount = 0;
    private hasSnapshot = false;
    warning = '';

    get state(): Readonly<AppState> {
        return this.stateValue;
    }

    init(): Promise<void> {
        if (!this.listening) {
            this.listening = true;
            onStorageChanged(this.queueReload);
        }
        this.initialized ??= exclusive(async (device) => {
            const stored = await storageGet<Stored>(null);
            const synced = isRecord(stored.settings) ? stored.settings : {};
            const wallpaper = device.wallpaper ?? await this.adoptSyncedWallpaper(synced.wallpaper);
            try {
                this.stateValue = this.read(stored, wallpaper);
                await this.cacheBookmarks(this.stateValue);
            } catch (error) {
                // Keep the settings and restore UI available even on a cold start.
                this.stateValue.settings = sanitizeSettings({ ...synced, wallpaper });
                this.stateValue.recentSearches = normalizeRecentSearches(stored.recentSearches);
                const cache = await chrome.storage.session?.get('lastGoodBookmarks').catch(() => null);
                if (Array.isArray(cache?.lastGoodBookmarks?.bookmarks)) {
                    this.stateValue.bookmarks = sanitizeBookmarks(cache.lastGoodBookmarks.bookmarks);
                    this.stateValue.folders = normalizeFolders(cache.lastGoodBookmarks.folders, this.stateValue.bookmarks);
                    this.hasSnapshot = true;
                }
                this.report(error);
            }
            this.emit(ALL_CHANGES);
        });
        this.initialized.catch(() => { this.initialized = null; });
        return this.initialized;
    }

    async updateSettings<S extends SettingsSection>(
        section: S,
        patch: Partial<AppSettings[S]>
    ): Promise<void> {
        await this.commit((draft) => {
            draft.settings = sanitizeSettings({
                ...draft.settings,
                [section]: { ...draft.settings[section], ...patch }
            });
        }, ['settings'], [`settings.${section}`]);
    }

    async addFolder(value: string): Promise<boolean> {
        const name = cleanText(value, 80);
        checkName(name);
        let added = false;
        await this.commit((draft) => {
            if (!name || draft.folders.includes(name)) return false;
            draft.folders.push(name);
            added = true;
        }, ['folders']);
        return added;
    }

    async renameFolder(from: string, to: string): Promise<boolean> {
        const name = cleanText(to, 80);
        checkName(name);
        let renamed = false;
        await this.commit((draft) => {
            if (!draft.folders.includes(from)) throw missingFolder();
            if (!name || from === ROOT_FOLDER || (name !== from && draft.folders.includes(name))) return false;
            draft.folders = draft.folders.map((folder) => folder === from ? name : folder);
            draft.bookmarks.forEach((bookmark) => {
                if (bookmark.folder === from) bookmark.folder = name;
            });
            renumberFolders(draft.bookmarks);
            renamed = true;
        }, ['folders', 'bookmarks']);
        return renamed;
    }

    async deleteFolder(folder: string): Promise<void> {
        if (folder === ROOT_FOLDER) return;
        await this.commit((draft) => {
            draft.folders = draft.folders.filter((item) => item !== folder);
            draft.bookmarks.forEach((bookmark) => {
                if (bookmark.folder === folder) bookmark.folder = ROOT_FOLDER;
            });
            renumberFolders(draft.bookmarks);
        }, ['folders', 'bookmarks']);
    }

    async addBookmark(input: Pick<Bookmark, 'name' | 'url' | 'icon' | 'folder'>): Promise<Bookmark> {
        let bookmark: Bookmark | null = null;
        await this.commit((draft) => {
            bookmark = normalizeBookmarkInput(input, draft);
            draft.bookmarks.push(bookmark);
            if (!draft.lastBackupPrompt) draft.lastBackupPrompt = Date.now();
        }, ['bookmarks', 'lastBackupPrompt']);
        return bookmark!;
    }

    async updateBookmark(id: Bookmark['id'], input: Pick<Bookmark, 'name' | 'url' | 'icon' | 'folder'>): Promise<void> {
        await this.commit((draft) => {
            const index = draft.bookmarks.findIndex((bookmark) => String(bookmark.id) === String(id));
            if (index < 0) throw new Error('找不到该书签');
            const previous = draft.bookmarks[index];
            const next = normalizeBookmarkInput(input, draft, previous.id);
            next.order = previous.folder === next.folder
                ? previous.order
                : draft.bookmarks.filter((bookmark) => bookmark.folder === next.folder).length;
            draft.bookmarks[index] = next;
            renumberFolders(draft.bookmarks);
        }, ['bookmarks']);
    }

    async deleteBookmark(id: Bookmark['id']): Promise<void> {
        await this.commit((draft) => {
            draft.bookmarks = draft.bookmarks.filter((bookmark) => String(bookmark.id) !== String(id));
            renumberFolders(draft.bookmarks);
        }, ['bookmarks']);
    }

    async moveBookmark(id: Bookmark['id'], targetFolder: string, targetId?: Bookmark['id']): Promise<void> {
        await this.commit((draft) => {
            const bookmark = draft.bookmarks.find((item) => String(item.id) === String(id));
            if (!bookmark) throw new Error('找不到拖动的书签');
            const destination = requireFolder(draft.folders, targetFolder);
            const source = bookmark.folder;
            bookmark.folder = destination;
            const destinationList = draft.bookmarks
                .filter((item) => item.folder === destination && String(item.id) !== String(id))
                .sort(compareBookmarks);
            const foundIndex = targetId === undefined
                ? destinationList.length
                : destinationList.findIndex((item) => String(item.id) === String(targetId));
            const targetIndex = foundIndex < 0 ? destinationList.length : foundIndex;
            destinationList.splice(targetIndex, 0, bookmark);
            destinationList.forEach((item, index) => { item.order = index; });
            if (source !== destination) normalizeFolderOrder(draft.bookmarks, source);
        }, ['bookmarks']);
    }

    async removeRecentSearch(query: string): Promise<void> {
        await this.commit((draft) => {
            draft.recentSearches = draft.recentSearches.filter((item) => item !== query);
        }, ['recentSearches']);
    }

    async saveRecentSearch(query: string): Promise<void> {
        const value = cleanText(query, 200);
        if (!value) return;
        await this.commit((draft) => {
            if (!draft.settings.layout.saveSearches) return false;
            draft.recentSearches = fitRecentSearches([value, ...draft.recentSearches.filter((item) => item !== value)]);
        }, ['recentSearches']);
    }

    async setLastBackupPrompt(value = Date.now()): Promise<void> {
        await this.commit((draft) => {
            draft.lastBackupPrompt = value;
            draft.nextBackupReminder = 0;
        }, ['lastBackupPrompt', 'nextBackupReminder']);
    }

    async snoozeBackup(): Promise<void> {
        await this.commit((draft) => {
            draft.nextBackupReminder = Date.now() + 86400000;
        }, ['nextBackupReminder']);
    }

    /** Capture settings and both Blobs under the same lock, encode them after release. */
    snapshot(includeMedia: boolean): Promise<{ state: AppState; media?: MediaSnapshot; recovered?: boolean }> {
        return exclusive(async ({ wallpaper }) => {
            const stored = await storageGet<Stored>(null);
            let state: AppState;
            try {
                state = this.read(stored, wallpaper);
            } catch (error) {
                if (includeMedia || !this.hasSnapshot) throw error;
                // A recovery download must never write a reminder into a broken sync area.
                return { state: structuredClone(this.stateValue), media: undefined, recovered: true };
            }
            return { state, media: includeMedia ? await mediaStore.snapshot() : undefined };
        });
    }

    replaceImportedData(next: AppState, media?: MediaSnapshot): Promise<void> {
        return exclusive(async ({ wallpaper }) => {
            checkFolders(next.folders);
            const stored = await storageGet<Stored>(null);
            const encoded = encodeBookmarks(next.bookmarks);
            const state = { ...next, recentSearches: fitRecentSearches(next.recentSearches) };
            const save = (id: string) => storageSet({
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
                await changeMedia(previous, state.settings.wallpaper, media, 'import', save);
            } else {
                // A data-only restore must not replace this device's wallpaper.
                state.settings = { ...state.settings, wallpaper: wallpaper ?? this.state.settings.wallpaper };
                await save(crypto.randomUUID());
            }
            await this.cleanChunks(stored, encoded.count);
            await this.publish(state);
        });
    }

    reset(): Promise<void> {
        return exclusive(async ({ wallpaper }) => {
            const state = initialState();
            await changeMedia(wallpaper ?? this.state.settings.wallpaper, state.settings.wallpaper,
                { image: null, video: null }, 'reset', storageClear);
            if (!this.hasSnapshot) await this.cacheBookmarks(state);
            await this.publish(state);
        });
    }

    replaceWallpaper(patch: Partial<WallpaperSettings>, media: MediaSnapshot): Promise<void> {
        return exclusive(async ({ wallpaper }) => {
            const previous = wallpaper ?? this.state.settings.wallpaper;
            const next = sanitizeSettings({ wallpaper: { ...previous, ...patch } }).wallpaper;
            if (next.value && next.value === previous.value) next.value = bumpWallpaperVersion(next.value);
            await changeMedia(previous, next, media, 'wallpaper');
            this.publishWallpaper(next);
        });
    }

    private read(stored: Stored, wallpaper = this.state.settings.wallpaper): AppState {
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

    private async adoptSyncedWallpaper(value: unknown): Promise<WallpaperSettings> {
        const wallpaper = sanitizeSettings({ wallpaper: value }).wallpaper;
        const kind = wallpaper.type === 'video' ? 'video' : wallpaper.type === 'local' ? 'image' : null;
        try {
            if (kind && !await this.hasMedia(kind)) {
                Object.assign(wallpaper, { type: 'gradient', value: '', framing: DEFAULT_SETTINGS.wallpaper.framing });
            }
            await localSet({ wallpaper });
        } catch {
            // Do not persist "missing" after a transient IDB failure. Next open retries.
            this.warning = '无法读取或迁移本机壁纸，将在下次打开时重试';
        }
        return wallpaper;
    }

    /** A complete, session-only copy survives a tab closing, never a browser restart. */
    private async cacheBookmarks(state: AppState): Promise<void> {
        this.hasSnapshot = state.bookmarks.length > 0 || state.folders.length > 1;
        const session = chrome.storage.session;
        if (!session) return;
        try {
            if (this.hasSnapshot) {
                const lastGoodBookmarks = { bookmarks: state.bookmarks, folders: state.folders };
                await session.set({ lastGoodBookmarks });
            } else {
                await session.remove('lastGoodBookmarks');
            }
        } catch {
            // This tab still holds the complete snapshot; a cache failure cannot undo a committed sync write.
        }
    }

    private async publish(next: AppState): Promise<void> {
        clearTimeout(this.retryTimer);
        this.warning = '';
        this.retryCount = 0;
        const changes = diff(this.stateValue, next);
        if (changes.includes('bookmarks') || changes.includes('folders')) await this.cacheBookmarks(next);
        this.stateValue = next;
        if (changes.length) this.emit(changes);
    }

    private publishWallpaper(wallpaper: WallpaperSettings): void {
        if (JSON.stringify(this.state.settings.wallpaper) === JSON.stringify(wallpaper)) return;
        this.stateValue = { ...this.stateValue, settings: { ...this.state.settings, wallpaper } };
        this.emit(['settings.wallpaper']);
    }

    private report(error: unknown): void {
        const message = error instanceof Error ? error.message : '同步读取失败';
        if (message !== this.warning) {
            this.warning = message;
            this.dispatchEvent(new CustomEvent('warning', { detail: message }));
        }
        if (this.retryCount < 3) {
            clearTimeout(this.retryTimer);
            this.retryTimer = setTimeout(() => this.queueReload('sync', []), 500 * 2 ** this.retryCount++);
        }
    }

    private readonly queueReload = (area: 'sync' | 'local', keys: string[]): void => {
        if (area === 'local' && keys.length && !keys.includes('wallpaper') && !keys.includes('pendingMedia')) return;
        this.reloadSync ||= area === 'sync';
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

    private commit(
        mutator: (draft: AppState) => void | false,
        keys: Array<keyof AppState>,
        changes: StoreChangeKey[] = keys
    ): Promise<void> {
        return exclusive(async ({ wallpaper }) => {
            if (changes.includes('settings.wallpaper')) {
                const draft = { ...this.stateValue, settings: { ...this.state.settings, wallpaper: wallpaper ?? this.state.settings.wallpaper } };
                if (mutator(draft) === false) return;
                await localSet({ wallpaper: draft.settings.wallpaper });
                this.publishWallpaper(draft.settings.wallpaper);
                return;
            }
            // The latest values must be read *inside* the shared lock, even if onChanged hasn't fired yet.
            const stored = await storageGet<Stored>(null);
            const draft = this.read(stored, wallpaper);
            if (mutator(draft) === false) {
                await this.publish(draft);
                return;
            }
            const values: Stored = {};
            let count: number | undefined;
            for (const key of keys) {
                if (key === 'settings') values.settings = syncedSettings(draft.settings);
                else if (key === 'bookmarks') {
                    const encoded = encodeBookmarks(draft.bookmarks);
                    Object.assign(values, encoded.values);
                    count = encoded.count;
                } else {
                    if (key === 'folders') checkFolders(draft.folders);
                    values[key] = draft[key];
                }
            }
            for (const key of Object.keys(values)) {
                if (key.startsWith('bookmarks.')) {
                    // Chrome can return object properties in a different order.
                    if (sameChunk(stored[key], values[key])) delete values[key];
                } else if (JSON.stringify(stored[key]) === JSON.stringify(values[key])) delete values[key];
            }
            if (Object.keys(values).length) await storageSet(values);
            if (count !== undefined) await this.cleanChunks(stored, count);
            await this.publish(draft);
        });
    }

    private async cleanChunks(stored: Stored, count: number): Promise<void> {
        const stale = staleBookmarkKeys(stored, count);
        // Rediscover leftovers from actual keys on every save, even after a failed remove.
        if (stale.length) await storageRemove(stale).catch(() => undefined);
    }

    private emit(changes: StoreChangeKey[]): void {
        this.dispatchEvent(new CustomEvent('change', { detail: { state: this.stateValue, changes } }));
    }
}

function sameChunk(old: unknown, next: unknown): boolean {
    if (!Array.isArray(old) || !Array.isArray(next) || old.length !== next.length) return false;
    return next.every((bookmark, index) => {
        const previous = old[index];
        return isRecord(previous) && Object.keys(previous).length === Object.keys(bookmark).length
            && Object.keys(bookmark).every(key => previous[key] === bookmark[key]);
    });
}

function requireFolder(folders: string[], name: string): string {
    if (!folders.includes(name)) throw missingFolder();
    return name;
}

/** Settings as they are synced: everything but the wallpaper, which stays on its device. */
function syncedSettings(settings: AppSettings): Omit<AppSettings, 'wallpaper'> {
    const { wallpaper: _wallpaper, ...synced } = settings;
    return synced;
}

/** chrome.storage.sync caps one item at 8 KB; recent searches in CJK can pass that well before the 20-entry limit. */
const RECENT_SEARCH_BUDGET = 7600;
const RECENT_SEARCH_LIMIT = 20;

/** The newest searches that fit one sync item; older ones drop off first. */
function fitRecentSearches(searches: string[]): string[] {
    const encoder = new TextEncoder();
    const kept: string[] = [];
    let size = encoder.encode('recentSearches[]').length;
    for (const search of searches.slice(0, RECENT_SEARCH_LIMIT)) {
        size += encoder.encode(JSON.stringify(search)).length + 1;
        if (size > RECENT_SEARCH_BUDGET) break;
        kept.push(search);
    }
    return kept;
}

function diff(previous: AppState, next: AppState): StoreChangeKey[] {
    const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
    return ALL_CHANGES.filter((change) => {
        if (!change.startsWith('settings.')) return !same(previous[change as keyof AppState], next[change as keyof AppState]);
        const section = change.slice('settings.'.length) as SettingsSection;
        return !same(previous.settings[section], next.settings[section]);
    });
}

function normalizeBookmarkInput(
    input: Pick<Bookmark, 'name' | 'url' | 'icon' | 'folder'>,
    state: Pick<AppState, 'bookmarks' | 'folders'>,
    id: Bookmark['id'] = `${Date.now()}-${crypto.randomUUID()}`
): Bookmark {
    const url = normalizeUrl(input.url);
    if (!url) throw new Error('请输入有效的网址');
    if (url.length > MAX_URL_LENGTH) throw new Error('网址过长，无法同步保存');
    const rawIcon = typeof input.icon === 'string' ? input.icon.trim() : '';
    const icon = isManagedFavicon(rawIcon) ? '' : sanitizeRemoteUrl(rawIcon, true);
    if (rawIcon && !icon) throw new Error('图标网址必须以 https:// 或 data:image/ 开头');
    if (icon.startsWith('data:') && icon.length > MAX_INLINE_ICON_LENGTH) {
        throw new Error('内嵌图标过大，请改用图标网址');
    }
    if (icon.startsWith('https:') && icon.length > 2048) {
        throw new Error('图标网址过长，无法同步保存');
    }
    const folder = requireFolder(state.folders, input.folder);
    return {
        id,
        url,
        folder,
        name: cleanText(input.name, 160) || new URL(url).hostname,
        icon,
        order: state.bookmarks.filter((bookmark) => bookmark.folder === folder && String(bookmark.id) !== String(id)).length
    };
}

function normalizeFolderOrder(bookmarks: Bookmark[], folder: string): void {
    bookmarks.filter((bookmark) => bookmark.folder === folder).sort(compareBookmarks)
        .forEach((bookmark, index) => { bookmark.order = index; });
}

function bumpWallpaperVersion(value: string): string {
    return value.replace(/\d+$/, (digits) => String(Number(digits) + 1));
}

export const appStore = new AppStore();
