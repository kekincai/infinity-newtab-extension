import { DEFAULT_SETTINGS, dataUrlToBlob, isRecord, sanitizeImportedData } from './backup';
import { checkFolders, encodeBookmarks } from './bookmark-storage';
import { blobToDataUrl, type MediaSnapshot } from './media-store';
import { appStore } from './store';
import { validateLocalMedia } from './wallpaper-service';

const VERSION = '2.0';
const PART = 3 * 1024 * 1024; // Multiples of three avoid padding between base64 chunks.

class BackupService {
    async prepare(value: unknown) {
        if (!isRecord(value) || !isRecord(value.data)) throw new Error('备份文件格式无效');
        if (value.version !== VERSION) throw new Error(`只支持 ${VERSION} 格式的备份（这个文件是 ${String(value.version ?? '未知')}）`);
        if (!Array.isArray(value.data.bookmarks)) throw new Error('备份缺少有效的书签列表，原数据未更改');
        const state = sanitizeImportedData(value.data);
        checkFolders(state.folders);
        encodeBookmarks(state.bookmarks);
        const dropped = value.data.bookmarks.length - state.bookmarks.length;
        if (dropped && !state.bookmarks.length) throw new Error('备份中没有可用的书签，原数据未更改');
        state.lastBackupPrompt = Date.now();
        const wallpaper = state.settings.wallpaper;
        const selected = wallpaper.type === 'video' ? 'video' : wallpaper.type === 'local' ? 'image' : null;
        let media: MediaSnapshot | undefined;
        if (Object.hasOwn(value, 'localMedia')) {
            if (!isRecord(value.localMedia)) throw new Error('备份中的壁纸数据格式无效');
            if (!Object.hasOwn(value.localMedia, 'image') && !Object.hasOwn(value.localMedia, 'video')) {
                throw new Error('备份缺少壁纸数据，原数据未更改');
            }
            media = { image: null, video: null };
            for (const kind of ['image', 'video'] as const) {
                const data = value.localMedia[kind];
                if (data == null) continue;
                const blob = dataUrlToBlob(data);
                if (!blob || !blob.size || (blob.type !== 'application/octet-stream' && !blob.type.startsWith(kind + '/'))) {
                    throw new Error('备份中的壁纸文件无效，原数据未更改');
                }
                await validateLocalMedia(blob, kind);
                media[kind] = blob;
            }
        }
        if (selected && !media?.[selected]) throw new Error('备份缺少所选壁纸文件，原数据未更改');
        if (selected) wallpaper.value = `${wallpaper.value.startsWith('online') ? 'online' : 'local'}-${Date.now()}`;
        return { state, media, dropped };
    }

    async read(file: File): Promise<unknown> {
        try {
            return JSON.parse(await file.text());
        } catch {
            throw new Error('无法读取 JSON 备份文件，请检查文件格式和大小');
        }
    }

    async exportBlob(includeMedia: boolean): Promise<{ blob: Blob; recovered?: boolean }> {
        const { state, media, recovered } = await appStore.snapshot(includeMedia);
        state.lastBackupPrompt = 0;
        delete state.nextBackupReminder;
        if (!media) state.settings.wallpaper = DEFAULT_SETTINGS.wallpaper;
        const selected = state.settings.wallpaper.type;
        if (media && ((selected === 'video' && !media.video) || (selected === 'local' && !media.image))) {
            throw new Error('找不到当前壁纸，请选择不含壁纸的备份');
        }
        const head = JSON.stringify({ version: VERSION, exportDate: new Date().toISOString(), data: state });
        if (!media) return { blob: new Blob([head], { type: 'application/json' }), recovered };
        // Preserve the 2.0 JSON layout without flattening a video-sized string twice.
        const parts: BlobPart[] = [head.slice(0, -1), ',"localMedia":{'];
        for (const kind of ['image', 'video'] as const) {
            parts.push(kind === 'image' ? '"image":' : ',"video":');
            const blob = media[kind];
            if (!blob) {
                parts.push('null');
                continue;
            }
            // Only the type itself: a parameter could hold a comma and break the data URL apart.
            const type = blob.type.split(';')[0].trim() || 'application/octet-stream';
            parts.push(JSON.stringify('data:' + type + ';base64,').slice(0, -1));
            for (let i = 0; i < blob.size; i += PART) {
                const url = await blobToDataUrl(blob.slice(i, i + PART));
                parts.push(new Blob([url.slice(url.indexOf(',') + 1)]));
            }
            parts.push('"');
        }
        parts.push('}}');
        return { blob: new Blob(parts, { type: 'application/json' }) };
    }

    async createBackup(includeMedia = true): Promise<void> {
        const { blob, recovered } = await this.exportBlob(includeMedia);
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `infinity-newtab-${recovered ? 'recovery' : 'backup'}-${new Date().toISOString().slice(0, 10)}.json`;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        if (!recovered) await appStore.setLastBackupPrompt();
    }
}

export const backupService = new BackupService();
