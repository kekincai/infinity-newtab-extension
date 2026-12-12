import { mediaStore, type MediaSnapshot } from './media-store';
import { localGet, localSet, storageGet } from './storage';
import type { WallpaperSettings } from './types';

type Pending = {
    id: string;
    operation: 'import' | 'reset' | 'wallpaper';
    previous: WallpaperSettings;
    committed?: boolean;
    prepared?: boolean;
};

type Device = { wallpaper?: WallpaperSettings; pendingMedia?: Pending | null };

let queue: Promise<unknown> = Promise.resolve();

/** One critical section per extension origin, including readers of multi-store updates. */
export function exclusive<T>(work: (device: Device) => Promise<T>): Promise<T> {
    const run = async () => {
        const device = await localGet<Device>(['wallpaper', 'pendingMedia']);
        const pending = device.pendingMedia;
        if (pending) {
            // A page can close after the sync write but before deleting its undo record.
            let committed = pending.committed === true;
            if (!committed && pending.operation === 'import') {
                committed = (await storageGet(['importCommit'])).importCommit === pending.id;
            } else if (!committed && pending.prepared && pending.operation === 'reset') {
                committed = !Object.keys(await storageGet(null)).length;
            }
            await mediaStore.finish(pending.id, !committed);
            if (!committed) device.wallpaper = pending.previous;
            await localSet({ wallpaper: device.wallpaper, pendingMedia: null });
        }
        return work(device);
    };
    if (globalThis.navigator?.locks) return navigator.locks.request('infinity-state', run);
    // Node tests and non-secure previews have no extension origin.
    const result = queue.then(run, run);
    queue = result.catch(() => undefined);
    return result;
}

/**
 * Call only inside exclusive(). Until the final commit, any interrupted
 * operation can be undone using the device marker and the IDB undo record.
 */
export async function changeMedia(
    previous: WallpaperSettings,
    wallpaper: WallpaperSettings,
    media: MediaSnapshot,
    operation: Pending['operation'],
    sync?: (id: string) => Promise<void>
): Promise<void> {
    const pending: Pending = { id: crypto.randomUUID(), previous, operation };
    await localSet({ pendingMedia: pending });
    let swapped = false;
    try {
        await mediaStore.swap(pending.id, media);
        swapped = true;
        if (sync) {
            await localSet({ wallpaper, pendingMedia: { ...pending, prepared: true } });
            await sync(pending.id);
        } else {
            await localSet({ wallpaper, pendingMedia: { ...pending, committed: true } });
        }
    } catch (error) {
        try {
            if (swapped) await mediaStore.finish(pending.id, true);
            await localSet({ wallpaper: previous, pendingMedia: null });
        } catch (recovery) {
            throw new Error(`保存失败，原数据恢复尚未完成，请重新打开页面：${String(recovery)}`, { cause: error });
        }
        throw error;
    }
    // Once sync has committed, a cleanup failure must never roll back the media.
    try {
        await mediaStore.finish(pending.id, false);
        await localSet({ pendingMedia: null });
    } catch {
        // The next lock holder resumes cleanup before reading or writing.
    }
}
