import type { Bookmark } from './types';

/**
 * chrome.storage.sync caps every item at 8 KB, so one bookmarks array would
 * stop saving after roughly fifty entries. Bookmarks are split into numbered
 * chunks that each stay under the per-item limit.
 */
export const BOOKMARK_CHUNKS_KEY = 'bookmarkChunks';
const CHUNK_PREFIX = 'bookmarks.';
const ITEM_BUDGET = 7600;

export function bookmarkChunkKey(index: number): string {
    return `${CHUNK_PREFIX}${index}`;
}

export function encodeBookmarks(bookmarks: Bookmark[]): { values: Record<string, unknown>; count: number } {
    const encoder = new TextEncoder();
    const chunks: Bookmark[][] = [];
    let current: Bookmark[] = [];
    let size = 2;
    bookmarks.forEach((bookmark) => {
        const bytes = encoder.encode(JSON.stringify(bookmark)).length + 1;
        if (bytes + 2 > ITEM_BUDGET) throw new Error(`书签“${bookmark.name}”数据过大，无法同步`);
        if (current.length && size + bytes > ITEM_BUDGET) {
            chunks.push(current);
            current = [];
            size = 2;
        }
        current.push(bookmark);
        size += bytes;
    });
    if (current.length) chunks.push(current);
    const values: Record<string, unknown> = { [BOOKMARK_CHUNKS_KEY]: chunks.length };
    chunks.forEach((chunk, index) => { values[bookmarkChunkKey(index)] = chunk; });
    values.bookmarkDigest = digest(bookmarks);
    return { values, count: chunks.length };
}

// A consistency check for slices delivered at different times. Property order
// can change after a round trip through Chrome, so hash fields in fixed order.
function digest(rows: unknown[]): string {
    let hash = 2166136261;
    const data = JSON.stringify(rows, ['id', 'name', 'url', 'icon', 'folder', 'order']);
    for (let i = 0; i < data.length; ++i) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
    return hash.toString(16);
}

export function decodeBookmarks(stored: Record<string, unknown>): unknown[] {
    const count = BOOKMARK_CHUNKS_KEY in stored ? stored[BOOKMARK_CHUNKS_KEY] : 0;
    const error = new Error('书签同步尚不完整，已暂停覆盖写入。请稍后重试。有完整快照时可在“数据”中仅导出数据。');
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > 512) throw error;
    if (!(BOOKMARK_CHUNKS_KEY in stored) && Object.keys(stored).some(isChunk)) throw error;
    const rows: unknown[] = [];
    for (let i = 0; i < count; ++i) {
        const chunk = stored[bookmarkChunkKey(i)];
        if (!Array.isArray(chunk)) throw error;
        rows.push(...chunk);
    }
    if (stored.bookmarkDigest !== undefined && stored.bookmarkDigest !== digest(rows)) throw error;
    return rows;
}

function isChunk(key: string): boolean {
    return /^bookmarks\.\d+$/.test(key);
}

export function staleBookmarkKeys(stored: Record<string, unknown>, count: number): string[] {
    return Object.keys(stored).filter((key) => isChunk(key) && Number(key.slice(CHUNK_PREFIX.length)) >= count);
}

export function checkFolders(folders: string[]): void {
    if (new TextEncoder().encode('folders' + JSON.stringify(folders)).length > 8192) {
        throw new Error('文件夹名称合计超过同步单项 8 KB 上限，请缩短名称或减少文件夹');
    }
}
