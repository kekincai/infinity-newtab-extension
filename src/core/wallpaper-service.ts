import { DEFAULT_SETTINGS } from './backup';
import { exclusive } from './coordinator';
import { type MediaKind, type MediaSnapshot, mediaStore } from './media-store';
import { appStore } from './store';
import type { ResolvedTheme, WallpaperSettings } from './types';

const ONLINE_WALLPAPER = 'https://www.dmoe.cc/random.php';
/** A stalled download would otherwise keep the shuffle button busy forever. */
const ONLINE_TIMEOUT_MS = 20000;
const MAX_ONLINE_BYTES = 40 * 1024 * 1024;
const SAMPLE_SIZE = 32;
/** Above this average luminance the page switches to dark text. */
const LIGHT_THRESHOLD = 0.58;

/**
 * Downloads one random image and keeps it in IndexedDB, so every new tab shows
 * the same picture instantly instead of re-hitting the online API.
 */
export async function useOnlineWallpaper(): Promise<void> {
    let blob: Blob;
    try {
        // Avoid sending cookies or a referring page to the picture service.
        const response = await fetch(`${ONLINE_WALLPAPER}?t=${Date.now()}`, {
            cache: 'no-store',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            signal: AbortSignal.timeout(ONLINE_TIMEOUT_MS)
        });
        if (!response.ok) throw new Error(`在线壁纸服务暂时不可用（${response.status}）`);
        if (Number(response.headers.get('content-length')) > MAX_ONLINE_BYTES) {
            await response.body?.cancel();
            throw new Error('在线壁纸过大，已放弃下载');
        }
        const reader = response.body?.getReader();
        if (!reader) throw new Error('在线壁纸为空');
        const parts: BlobPart[] = [];
        let bytes = 0;
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            if (bytes > MAX_ONLINE_BYTES) {
                await reader.cancel();
                throw new Error('在线壁纸过大，已放弃下载');
            }
            parts.push(value);
        }
        blob = new Blob(parts, { type: response.headers.get('content-type') ?? '' });
    } catch (error) {
        if (error instanceof DOMException && error.name === 'TimeoutError') throw new Error('在线壁纸服务响应超时，请稍后再试');
        if (error instanceof TypeError) throw new Error('无法连接在线壁纸服务，请检查网络');
        throw error;
    }
    if (!blob.type.startsWith('image/')) throw new Error('在线壁纸服务返回的不是图片');
    await validateLocalMedia(blob, 'image');
    await storeWallpaper(blob, 'image', 'online');
}

/** Pictures and videos dragged or pasted from other apps can arrive without a type; the extension tells instead. */
const IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|webp|avif|bmp|tiff?)$/i;
const VIDEO_EXTENSIONS = /\.(mp4|m4v|mov|webm|ogv)$/i;
/** iPhone photos are often HEIC, which Chrome cannot decode. */
const HEIC = /^image\/hei[cf]/i;
const HEIC_EXTENSIONS = /\.hei[cf]$/i;

export function mediaKindOf(file: File): MediaKind | null {
    // A generic binary type says no more than no type at all.
    const untyped = !file.type || file.type === 'application/octet-stream';
    if (file.type.startsWith('video/') || (untyped && VIDEO_EXTENSIONS.test(file.name))) return 'video';
    if (file.type.startsWith('image/') || (untyped && (IMAGE_EXTENSIONS.test(file.name) || HEIC_EXTENSIONS.test(file.name)))) return 'image';
    return null;
}

/** Files from the picker, a drop or the clipboard all take this path. */
export async function useLocalWallpaper(file: File): Promise<void> {
    if (HEIC.test(file.type) || HEIC_EXTENSIONS.test(file.name)) {
        const isApple = /mac|iphone|ipad|ios/i.test(globalThis.navigator?.userAgentData?.platform ?? globalThis.navigator?.platform ?? '');
        throw new Error(isApple
            ? 'Chrome 无法显示 HEIC 格式的照片。请在“照片”中选中它，按 ⌘C 复制后在这里粘贴，或用“文件 → 导出”存为 JPEG'
            : 'Chrome 无法显示 HEIC 格式的照片，请先转换为 JPEG 或 PNG 后再选择');
    }
    const kind = mediaKindOf(file);
    if (!kind) throw new Error('请选择图片或视频文件');
    await validateLocalMedia(file, kind);
    await storeWallpaper(file, kind, 'local');
}

/**
 * Shows a picture or video still kept on this device again. The other one
 * stays kept, so it can be brought back later too.
 */
export async function recoverWallpaper(kind: MediaKind): Promise<void> {
    const media = await exclusive(() => mediaStore.snapshot());
    const blob = media[kind];
    if (!blob) throw new Error('找不到本机壁纸文件');
    await validateLocalMedia(blob, kind);
    await storeWallpaper(blob, kind, 'local', media);
}

export async function resetWallpaper(): Promise<void> {
    const { type, value, blur, overlay, framing } = DEFAULT_SETTINGS.wallpaper;
    await appStore.replaceWallpaper({ type, value, blur, overlay, framing }, { image: null, video: null });
}

export function wallpaperLabel(wallpaper: WallpaperSettings): string {
    if (wallpaper.type === 'video') return '本地视频';
    if (wallpaper.type === 'local') return wallpaper.value.startsWith('online') ? '在线壁纸' : '本地图片';
    return 'Twilight Bay';
}

let lastVersion = 0;
/** A new wallpaper replaces both kept files unless `kept` names the other one to keep. */
async function storeWallpaper(blob: Blob, kind: MediaKind, source: 'local' | 'online', kept: MediaSnapshot = { image: null, video: null }): Promise<void> {
    lastVersion = Math.max(Date.now(), lastVersion + 1);
    await appStore.replaceWallpaper({
        type: kind === 'video' ? 'video' : 'local',
        value: `${source}-${lastVersion}`,
        framing: DEFAULT_SETTINGS.wallpaper.framing
    }, { ...kept, [kind]: blob });
}

/**
 * A light, frosted backdrop for the space around a wallpaper shown whole:
 * colours from a thin strip along each edge of the picture (so the subject's
 * colours stay out), averaged per corner in OKLab and lifted to pale, muted
 * tints, laid out as soft corner glows over a pale base.
 */
export function backdropOf(data: Uint8ClampedArray | null): string {
    if (!data) return DEFAULT_BACKDROP;
    const ring = 4;
    const corners = Array.from({ length: 4 }, () => ({ a: 0, b: 0, n: 0 }));
    const all = { a: 0, b: 0, n: 0 };
    for (let y = 0; y < SAMPLE_SIZE; y += 1) {
        for (let x = 0; x < SAMPLE_SIZE; x += 1) {
            if (x >= ring && x < SAMPLE_SIZE - ring && y >= ring && y < SAMPLE_SIZE - ring) continue;
            const index = (y * SAMPLE_SIZE + x) * 4;
            const [a, b] = oklabAB(data[index], data[index + 1], data[index + 2]);
            const corner = corners[(y < SAMPLE_SIZE / 2 ? 0 : 2) + (x < SAMPLE_SIZE / 2 ? 0 : 1)];
            corner.a += a;
            corner.b += b;
            corner.n += 1;
            all.a += a;
            all.b += b;
            all.n += 1;
        }
    }
    const [topLeft, topRight, bottomLeft, bottomRight] = corners.map((corner) => paleTint(corner, 0.9, 0.06));
    const base = paleTint(all, 0.955, 0.025);
    return [
        `radial-gradient(70% 70% at 0% 0%, ${topLeft}, transparent)`,
        `radial-gradient(70% 70% at 100% 0%, ${topRight}, transparent)`,
        `radial-gradient(70% 70% at 0% 100%, ${bottomLeft}, transparent)`,
        `radial-gradient(70% 70% at 100% 100%, ${bottomRight}, transparent)`,
        `linear-gradient(${base}, ${base})`
    ].join(', ');
}

/** Twilight Bay's own edges: a night-blue sky over violet water. */
export const SCENE_BACKDROP = [
    'radial-gradient(70% 70% at 0% 0%, oklch(0.9 0.045 275), transparent)',
    'radial-gradient(70% 70% at 100% 0%, oklch(0.9 0.04 285), transparent)',
    'radial-gradient(70% 70% at 0% 100%, oklch(0.9 0.05 320), transparent)',
    'radial-gradient(70% 70% at 100% 100%, oklch(0.91 0.05 345), transparent)',
    'linear-gradient(oklch(0.955 0.02 300), oklch(0.955 0.02 300))'
].join(', ');

const DEFAULT_BACKDROP = 'linear-gradient(oklch(0.955 0.01 260), oklch(0.955 0.01 260))';

/** An average OKLab chroma/hue made pale: fixed high lightness, chroma capped, hue kept. */
function paleTint(total: { a: number; b: number; n: number }, lightness: number, maxChroma: number): string {
    if (!total.n) return `oklch(${lightness} 0 0)`;
    const a = total.a / total.n;
    const b = total.b / total.n;
    const chroma = Math.min(maxChroma, Math.hypot(a, b) * 0.6);
    const hue = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    return `oklch(${lightness} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
}

/** sRGB bytes to OKLab a/b coordinates (Björn Ottosson's definition). */
function oklabAB(red: number, green: number, blue: number): [number, number] {
    const linear = (value: number) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    };
    const r = linear(red);
    const g = linear(green);
    const b = linear(blue);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
}

/**
 * The picture shrunk to a few pixels, read once and shared by `toneOf` and
 * `backdropOf`; null when the frame cannot be read.
 */
export function samplePixels(source: CanvasImageSource): Uint8ClampedArray | null {
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_SIZE;
    canvas.height = SAMPLE_SIZE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    try {
        context.drawImage(source, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        return context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
    } catch {
        // An undecodable frame: the wallpaper still shows, with the default tone and backdrop.
        return null;
    }
}

export function toneOf(data: Uint8ClampedArray | null): ResolvedTheme {
    if (!data) return 'dark';
    let total = 0;
    for (let index = 0; index < data.length; index += 4) {
        total += (0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2]) / 255;
    }
    return total / (data.length / 4) > LIGHT_THRESHOLD ? 'light' : 'dark';
}

export async function validateLocalMedia(file: Blob, kind: MediaKind): Promise<void> {
    const url = URL.createObjectURL(file);
    let video: HTMLVideoElement | null = null;
    try {
        if (kind === 'image') {
            const image = new Image();
            image.src = url;
            await image.decode().catch(() => { throw new Error('图片文件无法解码，背景没有更改'); });
            return;
        }

        video = document.createElement('video');
        video.preload = 'auto';
        video.muted = true;
        video.playsInline = true;
        video.src = url;
        await waitForVideo(video);
        await video.play().catch(() => { throw new Error('视频无法播放，背景没有更改'); });
    } finally {
        if (video) releaseVideo(video);
        URL.revokeObjectURL(url);
    }
}

/** Stops a video and lets go of its file, so the decoder and the blob can be freed. */
export function releaseVideo(video: HTMLVideoElement): void {
    video.pause();
    video.removeAttribute('src');
    video.load();
}

async function waitForVideo(video: HTMLVideoElement): Promise<void> {
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    // One signal ends both listeners and the timeout, whichever comes first.
    const done = new AbortController();
    const { signal } = done;
    video.addEventListener('canplay', () => resolve(), { signal });
    video.addEventListener('error', () => reject(new Error('视频文件无法解码，背景没有更改')), { signal });
    const timeout = window.setTimeout(() => reject(new Error('读取视频超时，背景没有更改')), 10000);
    signal.addEventListener('abort', () => window.clearTimeout(timeout));
    video.load();
    try {
        await promise;
    } finally {
        done.abort();
    }
}
