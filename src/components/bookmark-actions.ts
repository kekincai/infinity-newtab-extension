import { appStore } from '../core/store';
import type { Bookmark, RecentSite } from '../core/types';
import { ROOT_FOLDER, cleanText, compareBookmarks, isAddressLike, siteLabel } from '../core/utils';
import { ICONS } from './icons';
import { type MenuAnchor, type MenuItem, confirmAction, notifyError, openMenu, promptText } from './ui-layer';

/** What the bookmark dialog opens with: a bookmark to edit, or a folder and draft to add to. */
export type BookmarkDialogDetail = { bookmark?: Bookmark; folder?: string; draft?: { url: string; name: string } };

/** Bookmarks outside any folder are stored under the folder name “全部” and shown as their own group, “书签”. */
export function folderLabel(folder: string): string {
    return folder === ROOT_FOLDER ? '书签' : folder === '书签' ? '书签（自建）' : folder;
}

export function findBookmark(id: string): Bookmark | undefined {
    return appStore.state.bookmarks.find((item) => String(item.id) === String(id));
}

function bookmarksIn(folder: string): Bookmark[] {
    return appStore.state.bookmarks.filter((bookmark) => bookmark.folder === folder).sort(compareBookmarks);
}

/** A bookmark saved under its bare address shows the site's name instead. */
export function bookmarkName(bookmark: Bookmark): string {
    const name = cleanText(bookmark.name, 160);
    return name && !isAddressLike(name) ? name : siteLabel(new URL(bookmark.url).hostname);
}

export function isExtensionUrl(url: string): boolean {
    return URL.parse(url)?.protocol === 'chrome-extension:';
}

/**
 * Extension pages cannot be opened through a plain link from another
 * extension, so they go through the tabs API, the way the link would have
 * opened: here, in a new tab (setting or `target`), or in the background
 * (⌘/Ctrl-click or the middle button).
 */
export function interceptExtensionLink(event: MouseEvent, link: HTMLAnchorElement): void {
    if (event.defaultPrevented || !isExtensionUrl(link.href)) return;
    event.preventDefault();
    const background = event.ctrlKey || event.metaKey || event.button === 1;
    if (background || link.target === '_blank') void openInNewTab(link.href, background);
    else void openInThisTab(link.href);
}

export async function openInThisTab(url: string): Promise<void> {
    try {
        const tab = await chrome.tabs.getCurrent();
        await chrome.tabs.update(tab?.id, { url });
    } catch (error) {
        notifyError(error);
    }
}

export async function openInNewTab(url: string, background = false): Promise<boolean> {
    try {
        await chrome.tabs.create(background ? { url, active: false } : { url });
        return true;
    } catch (error) {
        notifyError(error);
        return false;
    }
}

export function openBookmarkDialog(source: HTMLElement, detail: BookmarkDialogDetail): void {
    source.dispatchEvent(new CustomEvent('open-bookmark-dialog', { bubbles: true, composed: true, detail }));
}

export function bookmarkMenu(source: HTMLElement, bookmark: Bookmark, at: MenuAnchor): void {
    const destinations = appStore.state.folders.filter((folder) => folder !== bookmark.folder);
    // Reordering within the folder without a mouse (the menu opens with Shift+F10 or the context key too).
    const siblings = bookmarksIn(bookmark.folder);
    const index = siblings.findIndex((item) => String(item.id) === String(bookmark.id));
    // Moves made from the keyboard are announced with the new place, since nothing else says where the bookmark went.
    const name = bookmarkName(bookmark);
    const total = siblings.length;
    const reorder: MenuItem[] = [
        ...(index > 0 ? [
            { label: '上移', icon: ICONS.arrowUp, action: () => void moveBookmark(bookmark.id, bookmark.folder, siblings[index - 1].id, `“${name}”已上移，现在是第 ${index} 个，共 ${total} 个`) },
            ...(index > 1 ? [{ label: '移到最前', icon: ICONS.toTop, action: () => void moveBookmark(bookmark.id, bookmark.folder, siblings[0].id, `“${name}”已移到最前`) }] : [])
        ] : []),
        ...(index >= 0 && index < siblings.length - 1
            ? [{ label: '下移', icon: ICONS.arrowDown, action: () => void moveBookmark(bookmark.id, bookmark.folder, siblings[index + 2]?.id, `“${name}”已下移，现在是第 ${index + 2} 个，共 ${total} 个`) }]
            : [])
    ];
    openMenu([
        { label: '在新标签页打开', icon: ICONS.open, action: () => void openInNewTab(bookmark.url) },
        { label: '编辑…', icon: ICONS.edit, action: () => openBookmarkDialog(source, { bookmark }) },
        ...(reorder.length ? [{ separator: true } as const, ...reorder] : []),
        ...(destinations.length ? [
            { separator: true } as const,
            { heading: '移动到文件夹' } as const,
            ...destinations.map((folder) => ({ label: folderLabel(folder), icon: ICONS.move, action: () => void moveBookmark(bookmark.id, folder, undefined, `“${name}”已移到“${folderLabel(folder)}”`) }))
        ] : []),
        { separator: true },
        { label: '删除书签', icon: ICONS.trash, danger: true, action: () => void deleteBookmark(bookmark) }
    ], at, `“${name}”的操作`);
}

export function siteMenu(source: HTMLElement, site: RecentSite, at: MenuAnchor): void {
    openMenu([
        { label: '在新标签页打开', icon: ICONS.open, action: () => void openInNewTab(site.url) },
        { label: '添加到书签', icon: ICONS.plus, action: () => openBookmarkDialog(source, { draft: { url: site.url, name: site.title } }) }
    ], at, `“${site.title}”的操作`);
}

/** Moves a bookmark in front of another (or to the end of the folder); resolves false if saving failed. */
export async function moveBookmark(id: Bookmark['id'], folder: string, targetId?: Bookmark['id'], announcement = ''): Promise<boolean> {
    try {
        await appStore.moveBookmark(id, folder, targetId);
        if (announcement) document.ariaNotify?.(announcement);
        return true;
    } catch (error) {
        notifyError(error);
        return false;
    }
}

export async function deleteBookmark(bookmark: Bookmark): Promise<void> {
    const confirmed = await confirmAction({
        title: `删除“${bookmarkName(bookmark) || bookmark.url}”？`,
        confirmText: '删除',
        danger: true
    });
    if (confirmed) await appStore.deleteBookmark(bookmark.id).catch(notifyError);
}

export async function createFolder(): Promise<void> {
    const name = await promptText('新建文件夹', { label: '名称', placeholder: '例如：工作、娱乐' }, '创建');
    if (!name) return;
    try {
        if (await appStore.addFolder(name)) return;
        notifyError(new Error(`已经有名为“${name}”的文件夹`));
    } catch (error) { notifyError(error); }
}

export async function renameFolder(folder: string): Promise<void> {
    const name = await promptText('重命名文件夹', { label: '名称', value: folder });
    if (!name || name === folder) return;
    try {
        if (await appStore.renameFolder(folder, name)) return;
        notifyError(new Error(`已经有名为“${name}”的文件夹`));
    } catch (error) {
        notifyError(error);
    }
}

export async function deleteFolder(folder: string): Promise<void> {
    const count = bookmarksIn(folder).length;
    const confirmed = await confirmAction({
        title: `删除文件夹“${folderLabel(folder)}”？`,
        body: count ? `其中的 ${count} 个书签会移到“${folderLabel(ROOT_FOLDER)}”，不会被删除。` : '这个文件夹是空的。',
        confirmText: '删除',
        danger: true
    });
    if (confirmed) await appStore.deleteFolder(folder).catch(notifyError);
}
