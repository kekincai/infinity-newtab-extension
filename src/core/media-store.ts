export type MediaKind = 'image' | 'video';
/** The stored media at one moment, to put back if a later step fails. */
export type MediaSnapshot = Record<MediaKind, Blob | null>;

const DATABASE = 'infinity-wallpaper';
const STORE = 'wallpapers';
const KINDS: MediaKind[] = ['image', 'video'];

class MediaStore {
    private database: Promise<IDBDatabase> | null = null;

    async get(kind: MediaKind): Promise<Blob | null> {
        const database = await this.open();
        return new Promise((resolve, reject) => {
            const request = database.transaction(STORE, 'readonly').objectStore(STORE).get(kind);
            request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null);
            request.onerror = () => reject(request.error ?? new Error('无法读取本地壁纸'));
        });
    }

    async snapshot(): Promise<MediaSnapshot> {
        const [image, video] = await Promise.all(KINDS.map((kind) => this.get(kind)));
        return { image, video };
    }

    /** Both slots and their undo record change in one IndexedDB transaction. */
    async swap(id: string, next: MediaSnapshot): Promise<void> {
        const previous = await this.snapshot();
        await this.write((store) => {
            store.put({ id, previous }, 'undo');
            for (const kind of KINDS) {
                if (next[kind]) store.put(next[kind], kind);
                else store.delete(kind);
            }
        });
    }

    async finish(id: string, rollback: boolean): Promise<void> {
        await this.write((store) => {
            const request = store.get('undo');
            request.onsuccess = () => {
                const undo = request.result;
                if (undo?.id !== id) return;
                if (rollback) {
                    for (const kind of KINDS) {
                        if (undo.previous[kind]) store.put(undo.previous[kind], kind);
                        else store.delete(kind);
                    }
                }
                store.delete('undo');
            };
        });
    }

    private async write(run: (store: IDBObjectStore) => void): Promise<void> {
        const database = await this.open();
        await new Promise<void>((resolve, reject) => {
            const transaction = database.transaction(STORE, 'readwrite');
            try {
                run(transaction.objectStore(STORE));
            } catch (error) {
                transaction.abort();
                reject(error);
            }
            transaction.oncomplete = () => resolve();
            transaction.onabort = () => reject(transaction.error ?? new Error('本地壁纸存储已中止'));
        });
    }

    /** One connection for the page; it is dropped if it fails or another page upgrades the database. */
    private open(): Promise<IDBDatabase> {
        this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open(DATABASE, 1);
            request.onupgradeneeded = () => {
                if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
            };
            request.onsuccess = () => {
                const database = request.result;
                database.onversionchange = () => {
                    database.close();
                    this.database = null;
                };
                database.onclose = () => { this.database = null; };
                resolve(database);
            };
            request.onerror = () => reject(request.error ?? new Error('无法打开壁纸数据库'));
        });
        this.database.catch(() => { this.database = null; });
        return this.database;
    }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error ?? new Error('无法读取本地壁纸'));
        reader.readAsDataURL(blob);
    });
}

export const mediaStore = new MediaStore();
