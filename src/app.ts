import { appStore } from './core/store';
import { installChromeFallback } from './core/chrome-fallback';
import type { ResolvedTheme } from './core/types';
import { escapeHtml } from './core/utils';
import { mediaKindOf, useLocalWallpaper, useOnlineWallpaper } from './core/wallpaper-service';
import { BackupToast } from './components/backup-toast';
import { BookmarkDialog } from './components/bookmark-dialog';
import { BookmarkIndex } from './components/bookmark-index';
import { DashboardHeader } from './components/dashboard-header';
import { ICONS } from './components/icons';
import { GlassSystem } from './components/glass';
import { SearchBox } from './components/search-box';
import { SettingsPanel } from './components/settings-panel';
import { StatusStrip } from './components/status-strip';
import { hasOpenLayer, notify, notifyError } from './components/ui-layer';
import { WallpaperBadge } from './components/wallpaper-badge';
import { WallpaperSurface } from './components/wallpaper-surface';

installChromeFallback();

/** After this long without input the home screen fades to the clock alone. */
const IDLE_DELAY = 8000;

class InfinityNewTabApp extends HTMLElement {
    private wallpaperTone: ResolvedTheme = 'dark';
    private idleTimer = 0;
    private lastActivity = 0;
    private listeners: AbortController | null = null;

    private readonly updateClasses = () => {
        const { appearance } = appStore.state.settings;
        const theme = appearance.theme === 'auto' ? this.wallpaperTone : appearance.theme;
        document.body.classList.toggle('theme-light', theme === 'light');
        document.body.classList.toggle('theme-dark', theme === 'dark');
        document.body.classList.toggle('glass-tinted', appearance.glass === 'tinted');
        document.body.classList.toggle('reduce-transparency', appearance.reduceTransparency);
        document.body.classList.toggle('hdr-highlights', appearance.hdrHighlights);
    };

    private readonly onStoreChange = (event: Event) => {
        const changes = (event as CustomEvent<{ changes?: string[] }>).detail?.changes;
        if (!changes || changes.includes('settings.appearance')) this.updateClasses();
        if (!changes || changes.includes('settings.wallpaper')) this.wake();
    };

    async connectedCallback(): Promise<void> {
        this.innerHTML = '<div class="app-loading" role="status"><span></span><p>正在载入书签…</p></div>';
        try {
            await appStore.init();
            if (!this.isConnected) return;
            this.updateClasses();
            // Every page-wide listener shares one signal, so disconnecting removes them all.
            this.listeners = new AbortController();
            const { signal } = this.listeners;
            this.render(signal);
            if (appStore.warning) notify(appStore.warning, 'error', 10000);
            appStore.addEventListener('warning', () => notify(appStore.warning, 'error', 10000), { signal });
            appStore.addEventListener('change', this.onStoreChange, { signal });
            window.addEventListener('keydown', this.onKeyDown, { signal });
            window.addEventListener('dragover', this.onFileDragOver, { signal });
            window.addEventListener('drop', this.onFileDrop, { signal });
            ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focusin'].forEach((type) => {
                window.addEventListener(type, this.wake, { passive: true, capture: true, signal });
            });
            this.wake();
        } catch (error) {
            this.innerHTML = `<div class="app-error"><h1>新标签页加载失败</h1><p>${escapeHtml(error instanceof Error ? error.message : '未知错误')}</p></div>`;
        }
    }

    disconnectedCallback(): void {
        this.listeners?.abort();
        this.listeners = null;
        window.clearTimeout(this.idleTimer);
    }

    private render(signal: AbortSignal): void {
        this.addEventListener('wallpaper-error', this.onWallpaperError as EventListener, { signal });
        this.addEventListener('wallpaper-tone', this.onWallpaperTone as EventListener, { signal });
        this.innerHTML = `
            <wallpaper-surface></wallpaper-surface>
            <div class="home">
                <header class="top-bar">
                    <status-strip></status-strip>
                    <button class="glass round-button shuffle-wallpaper" type="button" data-glass aria-label="换一个在线壁纸" title="换一个在线壁纸">${ICONS.shuffle}</button>
                    <button class="glass round-button settings-trigger" type="button" data-glass aria-label="设置" title="设置">${ICONS.settings}</button>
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
        this.querySelector('.settings-trigger')?.addEventListener('click', () => this.settings?.open());
        this.querySelector('.shuffle-wallpaper')?.addEventListener('click', (event) => void this.shuffleWallpaper(event.currentTarget as HTMLButtonElement));
    }

    private get search(): SearchBox | null {
        return this.querySelector('search-box');
    }

    private get settings(): SettingsPanel | null {
        return this.querySelector('settings-panel');
    }

    private async shuffleWallpaper(button: HTMLButtonElement): Promise<void> {
        if (button.classList.contains('is-busy')) return;
        button.classList.add('is-busy');
        button.setAttribute('aria-busy', 'true');
        try {
            await useOnlineWallpaper();
        } catch (error) {
            notifyError(error);
        } finally {
            button.classList.remove('is-busy');
            button.removeAttribute('aria-busy');
        }
    }

    /**
     * Any input brings the interface back and restarts the idle countdown. Input
     * only records its time; the one pending timer checks it when it fires.
     */
    private readonly wake = (): void => {
        // Only when it changes: even a no-op classList.remove queues a mutation record, and the glass system wakes on every one.
        if (document.body.classList.contains('is-idle')) document.body.classList.remove('is-idle');
        this.lastActivity = Date.now();
        if (!appStore.state.settings.wallpaper.idleHide) {
            window.clearTimeout(this.idleTimer);
            this.idleTimer = 0;
            return;
        }
        if (!this.idleTimer) this.idleTimer = window.setTimeout(this.goIdle, IDLE_DELAY);
    };

    private readonly goIdle = (): void => {
        this.idleTimer = 0;
        const remaining = this.lastActivity + IDLE_DELAY - Date.now();
        if (remaining > 0) {
            this.idleTimer = window.setTimeout(this.goIdle, remaining);
            return;
        }
        // Stay awake while something is open or being typed into.
        if (hasOpenLayer() || isTypingTarget(document.activeElement)) {
            this.wake();
            return;
        }
        document.body.classList.add('is-idle');
    };

    /**
     * A photo or video dropped on the home screen becomes the wallpaper, instead
     * of Chrome leaving the new tab to open the file. The settings window handles
     * its own drops first.
     */
    private readonly onFileDragOver = (event: DragEvent): void => {
        if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = hasOpenLayer() ? 'none' : 'copy';
    };

    private readonly onFileDrop = (event: DragEvent): void => {
        if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return;
        event.preventDefault();
        if (hasOpenLayer()) return;
        const files = [...event.dataTransfer.files];
        const file = files.find((item) => mediaKindOf(item)) ?? files[0];
        if (!file) return;
        void setDroppedWallpaper(file);
    };

    private readonly onWallpaperTone = (event: CustomEvent<{ tone: ResolvedTheme }>): void => {
        this.wallpaperTone = event.detail.tone;
        this.updateClasses();
    };

    private readonly onWallpaperError = (event: CustomEvent<{ message?: string }>): void => {
        notify(`背景加载失败：${event.detail?.message || '未知错误'}。`, 'error', 8000);
    };

    private readonly onKeyDown = (event: KeyboardEvent): void => {
        const commandK = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
        if (commandK && this.search?.hasFocus) {
            event.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur();
            return;
        }
        if (hasOpenLayer()) return;
        if (commandK || (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isTypingTarget(event.target))) {
            event.preventDefault();
            this.search?.focusField();
        }
    };
}

/** A large video takes a moment to check and store; say so, and say when it is done. */
async function setDroppedWallpaper(file: File): Promise<void> {
    notify('正在设为壁纸…');
    try {
        await useLocalWallpaper(file);
        notify('已设为壁纸', 'success');
    } catch (error) {
        notifyError(error);
    }
}

function isTypingTarget(target: EventTarget | null): boolean {
    return target instanceof HTMLInputElement
        || target instanceof HTMLTextAreaElement
        || target instanceof HTMLSelectElement
        || (target instanceof HTMLElement && target.isContentEditable);
}

const elements: Array<[string, CustomElementConstructor]> = [
    ['glass-system', GlassSystem],
    ['wallpaper-surface', WallpaperSurface],
    ['wallpaper-badge', WallpaperBadge],
    ['status-strip', StatusStrip],
    ['dashboard-header', DashboardHeader],
    ['search-box', SearchBox],
    ['bookmark-index', BookmarkIndex],
    ['settings-panel', SettingsPanel],
    ['bookmark-dialog', BookmarkDialog],
    ['backup-toast', BackupToast],
    ['infinity-newtab-app', InfinityNewTabApp]
];

elements.forEach(([name, constructor]) => {
    if (!customElements.get(name)) customElements.define(name, constructor);
});
