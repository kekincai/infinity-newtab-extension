import { exclusive } from '../core/coordinator';
import { mediaStore } from '../core/media-store';
import { appStore } from '../core/store';
import type { ResolvedTheme } from '../core/types';
import { SCENE_BACKDROP, backdropOf, samplePixels, toneOf } from '../core/wallpaper-service';
import { StoreElement } from './base';
import { notifyError } from './ui-layer';
import { WallpaperFramer, sameFraming } from './wallpaper-framing';

export type WallpaperState = { animated: boolean; paused: boolean; reason: string };

type BatteryManager = EventTarget & { charging: boolean };
type Size = { width: number; height: number };

/** Matches the stylesheet, which stops the scene's animations for reduced motion. */
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
/** Twilight Bay is drawn on a 1440 × 900 canvas. */
const SCENE_SIZE: Size = { width: 1440, height: 900 };
/** Extra margin past the window on every side, on top of the blur radius, so a blurred edge never shows. */
const BLEED = 10;
/** Once the picture covers less of the window than this, most text sits on the pale backdrop. */
const LIGHT_BACKDROP_BELOW = 0.75;

/**
 * Full-bleed wallpaper: the built-in Twilight Bay scene, a cached image or a
 * looping video. Playback pauses for the user, on battery or in hidden tabs.
 */
export class WallpaperSurface extends StoreElement {
    protected readonly observedChanges = ['settings.wallpaper'] as const;
    private objectUrl = '';
    private renderToken = 0;
    private appliedMediaKey = '';
    private pendingMediaKey = '';
    /** Media that failed to load is not retried (nor reported again) until the wallpaper itself changes. */
    private failedMediaKey = '';
    private userPaused = false;
    private battery: BatteryManager | null = null;
    private readonly framer = new WallpaperFramer(this, {
        save: (framing) => {
            if (sameFraming(framing, appStore.state.settings.wallpaper.framing)) return;
            void appStore.updateSettings('wallpaper', { framing }).catch(error => { this.restorePreview(); notifyError(error); });
        },
        coverage: (share) => {
            this.coverage = share;
            this.reportTone();
        }
    });
    /** The window size, picture size and blur the media layer was last laid out for. */
    private layoutKey = '';
    private pictureTone: ResolvedTheme | null = null;
    private coverage = 1;
    /** The picture's own size; the media layer keeps its proportions so nothing inside it is cropped. */
    private naturalSize: Size = SCENE_SIZE;

    connectedCallback(): void {
        super.connectedCallback();
        this.framer.connect();
        window.addEventListener('resize', this.onResize);
        document.addEventListener('visibilitychange', this.syncPlayback);
        REDUCED_MOTION.addEventListener('change', this.syncPlayback);
        void navigator.getBattery?.().then((battery) => {
            if (!this.isConnected) return;
            this.battery = battery as unknown as BatteryManager;
            this.battery.addEventListener?.('chargingchange', this.syncPlayback);
            this.syncPlayback();
        }).catch(() => undefined);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.framer.disconnect();
        window.removeEventListener('resize', this.onResize);
        document.removeEventListener('visibilitychange', this.syncPlayback);
        REDUCED_MOTION.removeEventListener('change', this.syncPlayback);
        this.battery?.removeEventListener?.('chargingchange', this.syncPlayback);
        this.battery = null;
        ++this.renderToken;
        this.appliedMediaKey = this.pendingMediaKey = this.failedMediaKey = '';
        clearUnmuteWait();
        this.querySelectorAll('video').forEach(video => this.disposeVideo(video));
        this.releaseObjectUrl();
    }

    get state(): WallpaperState {
        const { type, pauseOnBattery, pauseWhenHidden } = appStore.state.settings.wallpaper;
        const reason = pauseOnBattery && this.battery && !this.battery.charging ? '使用电池时已暂停'
            : pauseWhenHidden && document.hidden ? '标签页不可见时已暂停' : '';
        const shown = this.appliedMediaKey ? this.appliedMediaKey.slice(0, this.appliedMediaKey.indexOf(':')) : type;
        // With reduced motion the scene is drawn still (see styles.css), so there is nothing to pause.
        const animated = shown === 'video' || (shown === 'gradient' && !REDUCED_MOTION.matches);
        return { animated, paused: Boolean(reason) || this.userPaused, reason };
    }

    togglePaused(): void {
        if (this.state.reason) return;
        this.userPaused = !this.userPaused;
        this.syncPlayback();
    }

    restorePreview(): void {
        this.endPreview();
        this.render();
    }

    protected render(): void {
        const wallpaper = appStore.state.settings.wallpaper;
        if (!this.querySelector('.wallpaper-media')) {
            this.innerHTML = '<div class="wallpaper-media"></div>';
        }
        this.style.setProperty('--wallpaper-blur', `${wallpaper.blur}px`);
        this.style.setProperty('--wallpaper-overlay', String(wallpaper.overlay / 100));
        // A framing saved by another tab, or a changed blur margin, is shown unless a gesture is under way here.
        if (this.layoutMedia() || (!this.framer.busy && !sameFraming(this.framer.framing, wallpaper.framing))) {
            this.framer.show(wallpaper.framing);
        }
        this.syncPlayback();
        const mediaKey = `${wallpaper.type}:${wallpaper.value}`;
        if (mediaKey === this.pendingMediaKey) return;
        ++this.renderToken;
        this.pendingMediaKey = '';
        if (mediaKey === this.failedMediaKey) return;
        this.failedMediaKey = '';
        if (mediaKey === this.appliedMediaKey) return;
        this.pendingMediaKey = mediaKey;
        void this.applyMedia(this.renderToken, mediaKey);
    }

    /**
     * Sizes the media layer to the picture's own proportions, just large enough
     * to cover the window (and the blur margin), centred. What falls outside the
     * window is cropped by the surface, not by the layer, so zooming out can
     * bring it back.
     */
    private layoutMedia(blur = appStore.state.settings.wallpaper.blur): boolean {
        const media = this.querySelector<HTMLElement>('.wallpaper-media');
        if (!media) return false;
        const bleed = blur + BLEED;
        const { width, height } = this.naturalSize;
        const key = `${innerWidth}x${innerHeight}|${width}x${height}|${bleed}`;
        if (key === this.layoutKey) return false;
        this.layoutKey = key;
        const cover = Math.max((innerWidth + bleed * 2) / width, (innerHeight + bleed * 2) / height);
        const w = width * cover;
        const h = height * cover;
        media.style.inset = `${(innerHeight - h) / 2}px auto auto ${(innerWidth - w) / 2}px`;
        media.style.width = `${w}px`;
        media.style.height = `${h}px`;
        this.dataset.bleed = String(bleed);
        return true;
    }

    /**
     * Shows a blur the settings slider is still being dragged through. The margin
     * past the window grows with it, so a blurred edge never shows the pale
     * backdrop, and releasing the slider lands without the picture jumping.
     */
    previewBlur(blur: number): void {
        this.style.setProperty('--wallpaper-blur', `${blur}px`);
        // A reset still springing back keeps going; it lays itself out again when it settles.
        if (this.layoutMedia(blur) && !this.framer.busy) this.framer.show(appStore.state.settings.wallpaper.framing);
    }

    /** Darkens live while the slider moves, following it without the usual easing. */
    previewOverlay(overlay: number): void {
        this.classList.add('is-adjusting');
        this.style.setProperty('--wallpaper-overlay', String(overlay / 100));
    }

    /** Springs the picture back to the default framing; the settled framing is saved as usual. */
    resetFraming(): void {
        this.framer.reset();
    }

    /** The slider was released: the eased dimming change comes back. */
    endPreview(): void {
        this.classList.remove('is-adjusting');
    }

    /** The saved framing is window-independent, so a resized window shows the same part of the picture. */
    private readonly onResize = (): void => {
        this.layoutMedia();
        this.framer.show(appStore.state.settings.wallpaper.framing);
    };

    private setPicture(size: Size, backdrop: string): void {
        if (size.width > 0 && size.height > 0) this.naturalSize = size;
        this.style.setProperty('--wallpaper-backdrop', backdrop);
        this.layoutMedia();
        this.framer.show(appStore.state.settings.wallpaper.framing);
    }

    private readonly syncPlayback = (): void => {
        const { paused } = this.state;
        this.classList.toggle('is-paused', paused);
        this.reportState();
        const video = this.querySelector<HTMLVideoElement>('.wallpaper-media video:not([data-loading])');
        if (!video) return;
        applySound(video, appStore.state.settings.wallpaper.sound);
        if (paused) video.pause();
        else if (video.paused) void video.play().catch(error => {
            if (!this.contains(video) || this.state.paused || error?.name === 'AbortError') return;
            this.userPaused = true;
            this.syncPlayback();
            this.reportError(error);
        });
    };

    private async applyMedia(token: number, mediaKey: string): Promise<void> {
        const wallpaper = appStore.state.settings.wallpaper;
        const host = this.querySelector('.wallpaper-media') as HTMLDivElement | null;
        if (!host) return;
        let candidateUrl = '';
        let candidateVideo: HTMLVideoElement | null = null;
        try {
            if (wallpaper.type === 'video') {
                const blob = await exclusive(() => mediaStore.get('video'));
                // A newer wallpaper was chosen while this one was being read.
                if (token !== this.renderToken) return;
                if (!blob) throw new Error('找不到已保存的视频背景');
                candidateUrl = URL.createObjectURL(blob);
                candidateVideo = document.createElement('video');
                candidateVideo.src = candidateUrl;
                candidateVideo.autoplay = true;
                candidateVideo.loop = true;
                candidateVideo.muted = true;
                candidateVideo.defaultMuted = true;
                candidateVideo.playsInline = true;
                candidateVideo.dataset.loading = '';
                candidateVideo.style.visibility = 'hidden';
                host.appendChild(candidateVideo);
                await candidateVideo.play();
                if (token !== this.renderToken) return;
                delete candidateVideo.dataset.loading;
                candidateVideo.style.removeProperty('visibility');
                const video = candidateVideo;
                const pixels = samplePixels(video);
                this.pictureTone = toneOf(pixels);
                this.commitMedia(host, candidateVideo, candidateUrl, '');
                this.setPicture({ width: video.videoWidth, height: video.videoHeight }, backdropOf(pixels));
                candidateUrl = '';
                candidateVideo = null;
            } else if (wallpaper.type === 'local') {
                const blob = await exclusive(() => mediaStore.get('image'));
                if (token !== this.renderToken) return;
                if (!blob) throw new Error('找不到已保存的图片背景');
                candidateUrl = URL.createObjectURL(blob);
                const image = new Image();
                image.src = candidateUrl;
                await image.decode();
                if (token !== this.renderToken) return;
                const pixels = samplePixels(image);
                this.pictureTone = toneOf(pixels);
                this.commitMedia(host, null, candidateUrl, `url("${candidateUrl}")`);
                this.setPicture({ width: image.naturalWidth, height: image.naturalHeight }, backdropOf(pixels));
                candidateUrl = '';
            } else {
                if (token !== this.renderToken) return;
                this.pictureTone = 'dark';
                this.commitMedia(host, null, '', '');
                host.innerHTML = SCENE;
                this.setPicture(SCENE_SIZE, SCENE_BACKDROP);
            }
            this.appliedMediaKey = mediaKey;
            this.failedMediaKey = '';
            this.userPaused = false;
            this.syncPlayback();
        } catch (error) {
            if (token === this.renderToken) {
                if (!this.appliedMediaKey) {
                    this.commitMedia(host, null, '', '');
                    host.innerHTML = SCENE;
                    this.appliedMediaKey = 'gradient:';
                    this.pictureTone = 'dark';
                    this.setPicture(SCENE_SIZE, SCENE_BACKDROP);
                }
                this.syncPlayback();
                this.failedMediaKey = mediaKey;
                this.reportError(error);
            }
        } finally {
            if (candidateVideo) this.disposeVideo(candidateVideo);
            if (candidateUrl) URL.revokeObjectURL(candidateUrl);
            if (this.renderToken === token) this.pendingMediaKey = '';
        }
    }

    private commitMedia(host: HTMLDivElement, video: HTMLVideoElement | null, objectUrl: string, background: string): void {
        const previousUrl = this.objectUrl;
        host.querySelectorAll('video').forEach((item) => { if (item !== video) this.disposeVideo(item); });
        host.replaceChildren(...(video ? [video] : []));
        host.style.backgroundImage = background;
        this.objectUrl = objectUrl;
        if (previousUrl && previousUrl !== objectUrl) URL.revokeObjectURL(previousUrl);
    }

    private reportState(): void {
        this.dispatchEvent(new CustomEvent<WallpaperState>('wallpaper-state', { bubbles: true, composed: true, detail: this.state }));
    }

    /**
     * The text colour “自动” picks: the picture's own brightness, unless it has
     * been shrunk so far that the text mostly sits on the pale frosted backdrop.
     */
    private reportTone(): void {
        if (!this.pictureTone) return;
        const tone = this.coverage < LIGHT_BACKDROP_BELOW ? 'light' : this.pictureTone;
        this.dispatchEvent(new CustomEvent('wallpaper-tone', { bubbles: true, composed: true, detail: { tone } }));
    }

    private reportError(error: unknown): void {
        this.dispatchEvent(new CustomEvent('wallpaper-error', {
            bubbles: true,
            composed: true,
            detail: { message: error instanceof Error ? error.message : '背景媒体加载失败' }
        }));
    }

    private releaseObjectUrl(): void {
        this.querySelectorAll<HTMLVideoElement>('.wallpaper-media video').forEach((video) => this.disposeVideo(video));
        if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
        this.objectUrl = '';
    }

    private disposeVideo(video: HTMLVideoElement): void {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
    }
}

/** The video to unmute at the first gesture; one pair of listeners waits for it however often playback syncs. */
let unmuteTarget: HTMLVideoElement | null = null;
let unmuteListener: (() => void) | null = null;

function clearUnmuteWait(): void {
    unmuteTarget = null;
    if (!unmuteListener) return;
    window.removeEventListener('pointerdown', unmuteListener, true);
    window.removeEventListener('keydown', unmuteListener, true);
    unmuteListener = null;
}

/** Unmuting before any user gesture would make Chrome pause the video, so wait for one. */
function applySound(video: HTMLVideoElement, sound: boolean): void {
    if (!sound) {
        video.muted = true;
        clearUnmuteWait();
        return;
    }
    if (navigator.userActivation?.hasBeenActive) {
        video.muted = false;
        clearUnmuteWait();
        return;
    }
    unmuteTarget = video;
    if (unmuteListener) return;
    unmuteListener = () => {
        const target = unmuteTarget;
        clearUnmuteWait();
        if (target?.isConnected && appStore.state.settings.wallpaper.sound) target.muted = false;
    };
    window.addEventListener('pointerdown', unmuteListener, true);
    window.addEventListener('keydown', unmuteListener, true);
}

/** Twilight Bay: the built-in animated scene, drawn in SVG so it costs no download. */
const SCENE = `
<svg class="scene" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
        <linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#121a3a"></stop>
            <stop offset="0.32" stop-color="#3a3f74"></stop>
            <stop offset="0.55" stop-color="#9a6390"></stop>
            <stop offset="0.7" stop-color="#e48b7f"></stop>
            <stop offset="0.8" stop-color="#ffc08e"></stop>
        </linearGradient>
        <radialGradient id="scene-sun-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#fff1d6" stop-opacity="1"></stop>
            <stop offset="0.25" stop-color="#ffd7a3" stop-opacity="0.8"></stop>
            <stop offset="1" stop-color="#ff9f7a" stop-opacity="0"></stop>
        </radialGradient>
        <linearGradient id="scene-water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#e9997f"></stop>
            <stop offset="0.35" stop-color="#8a5a82"></stop>
            <stop offset="1" stop-color="#1a1c3d"></stop>
        </linearGradient>
        <linearGradient id="scene-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#8b6a9a"></stop>
            <stop offset="1" stop-color="#b47a8e"></stop>
        </linearGradient>
    </defs>
    <g>
        <rect width="1440" height="720" fill="url(#scene-sky)"></rect>
        <g class="scene-stars" fill="#fff">
            <circle cx="180" cy="80" r="1.4"></circle>
            <circle cx="520" cy="60" r="1.2"></circle>
            <circle cx="1010" cy="70" r="1.3"></circle>
            <circle cx="1320" cy="90" r="1.4"></circle>
            <circle cx="1260" cy="240" r="0.8"></circle>
        </g>
        <g class="scene-stars" fill="#fff">
            <circle cx="340" cy="150" r="1"></circle>
            <circle cx="760" cy="110" r="0.9"></circle>
            <circle cx="1180" cy="160" r="1"></circle>
            <circle cx="90" cy="210" r="0.8"></circle>
        </g>
        <circle class="scene-halo" cx="930" cy="612" r="260" fill="url(#scene-sun-glow)" opacity="0.7"></circle>
        <circle cx="930" cy="640" r="64" fill="#fff0d2"></circle>
        <g class="scene-cloud-a" fill="#ffd9c4" opacity="0.32">
            <ellipse cx="300" cy="380" rx="220" ry="16"></ellipse>
            <ellipse cx="420" cy="366" rx="140" ry="12"></ellipse>
            <ellipse cx="1100" cy="430" rx="260" ry="14"></ellipse>
        </g>
        <g class="scene-cloud-b" fill="#f6b9b0" opacity="0.28">
            <ellipse cx="700" cy="300" rx="300" ry="11"></ellipse>
            <ellipse cx="1240" cy="520" rx="200" ry="10"></ellipse>
            <ellipse cx="160" cy="520" rx="180" ry="9"></ellipse>
        </g>
        <path d="M0 600 L120 560 L230 585 L360 520 L470 566 L600 540 L720 590 L840 560 L980 600 L1100 548 L1230 580 L1340 540 L1440 572 L1440 700 L0 700 Z" fill="url(#scene-far)" opacity="0.75"></path>
        <path d="M0 640 L90 612 L210 650 L330 596 L440 640 L560 618 L680 664 L780 640 L900 676 L1040 630 L1160 668 L1290 620 L1440 650 L1440 712 L0 712 Z" fill="#4a3b6a"></path>
        <path d="M0 690 L140 660 L260 684 L400 650 L520 690 L1000 694 L1120 662 L1260 684 L1440 664 L1440 720 L0 720 Z" fill="#26234a"></path>
        <rect y="712" width="1440" height="188" fill="url(#scene-water)"></rect>
        <g class="scene-glints" fill="#fff3dc">
            <rect x="870" y="726" width="120" height="3" rx="1.5"></rect>
            <rect x="850" y="764" width="160" height="2" rx="1"></rect>
            <rect x="866" y="810" width="128" height="1.6" rx="0.8"></rect>
            <rect x="820" y="866" width="210" height="1.4" rx="0.7"></rect>
        </g>
        <g class="scene-glints" fill="#fff3dc">
            <rect x="890" y="744" width="84" height="2.5" rx="1.2"></rect>
            <rect x="900" y="786" width="62" height="2" rx="1"></rect>
            <rect x="910" y="838" width="44" height="1.6" rx="0.8"></rect>
        </g>
        <path d="M0 760 C200 748 360 772 560 760 C760 748 980 776 1180 760 C1300 752 1380 756 1440 760" stroke="#ffd2b8" stroke-opacity="0.18" stroke-width="1.2" fill="none"></path>
        <path d="M0 820 C240 808 420 832 660 820 C880 808 1080 836 1300 820 C1360 816 1410 818 1440 820" stroke="#ffd2b8" stroke-opacity="0.12" stroke-width="1" fill="none"></path>
    </g>
</svg>`;
