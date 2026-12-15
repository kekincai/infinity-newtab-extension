import type { Bookmark } from '../core/types';
import {
    bookmarkIcon,
    bookmarkIconFallback,
    bookmarkIconSrcSet,
    cleanDisplayName,
    escapeHtml,
    faviconSrcSet,
    faviconUrl
} from '../core/utils';

/** Letter tiles stand in for sites whose favicon cannot be loaded. */
const TILE_COLORS: Array<[string, string, string]> = [
    ['#3a414a', '#0d1117', '#ffffff'],
    ['#ff5f57', '#d42a22', '#ffffff'],
    ['#ffd76a', '#f4a320', '#5a3800'],
    ['#ff8db8', '#e0447c', '#ffffff'],
    ['#b9a2ff', '#7446f5', '#ffffff'],
    ['#4fb0ff', '#0a68ec', '#ffffff'],
    ['#53d891', '#169a55', '#ffffff'],
    ['#ffa35c', '#f06a12', '#ffffff'],
    ['#8b8ff8', '#5056d8', '#ffffff']
];

type IconSource = { url: string; name: string; bookmark?: Bookmark };

/** `size` is the icon's CSS size in px; the browser picks the favicon resolution from it. */
export function siteIcon({ url, name, bookmark }: IconSource, className: string, size: number): string {
    const host = hostOf(url);
    const letter = Array.from(cleanDisplayName(name) || host || '?')[0]?.toUpperCase() ?? '?';
    const [from, to, ink] = TILE_COLORS[hash(host) % TILE_COLORS.length];
    const srcset = bookmark ? bookmarkIconSrcSet(bookmark) : faviconSrcSet(url);
    const fallback = bookmark ? bookmarkIconFallback(bookmark) : '';
    const image = `<img referrerpolicy="no-referrer" src="${escapeHtml(bookmark ? bookmarkIcon(bookmark) : faviconUrl(url))}"`
        + (srcset ? ` srcset="${escapeHtml(srcset)}" sizes="${size}px"` : '')
        + (fallback ? ` data-icon-fallback="${escapeHtml(fallback)}" data-icon-size="${size}"` : '')
        + ` alt="" ${bookmark ? '' : 'loading="lazy" '}decoding="async" draggable="false">`;
    return `<span class="app-icon ${className}" style="--tile-from:${from};--tile-to:${to};--tile-ink:${ink}">${image}<span class="app-letter" aria-hidden="true">${escapeHtml(letter)}</span></span>`;
}

/**
 * Custom icon → Chrome favicon → letter tile. A custom raster too small to be
 * sharp at its size on this screen gives way to Chrome's favicon; a vector
 * icon is sharp at any size and stays.
 */
export function bindSiteIcons(root: ParentNode): void {
    root.querySelectorAll<HTMLImageElement>('.app-icon > img').forEach((image) => {
        if (image.dataset.bound) return;
        image.dataset.bound = 'true';
        const tile = image.parentElement!;
        const fallback = image.dataset.iconFallback;
        const useFallback = () => {
            if (!fallback || image.dataset.fallbackUsed === 'true') {
                tile.classList.add('is-letter');
                return;
            }
            image.dataset.fallbackUsed = 'true';
            image.removeAttribute('srcset');
            image.src = fallback;
        };
        image.addEventListener('load', () => {
            if (!fallback || image.dataset.fallbackUsed === 'true' || isVector(image.currentSrc || image.src)) return;
            const needed = Number(image.dataset.iconSize) * (window.devicePixelRatio || 1);
            if (image.naturalWidth > 0 && image.naturalWidth < needed) useFallback();
        });
        image.addEventListener('error', useFallback);
        if (image.complete && image.naturalWidth === 0 && image.getAttribute('src')) useFallback();
    });
}

function isVector(src: string): boolean {
    return /^data:image\/svg\+xml[;,]/i.test(src) || /\.svg$/i.test(URL.parse(src)?.pathname ?? '');
}

export function hostOf(url: string): string {
    return URL.parse(url)?.hostname.replace(/^www\./, '') ?? '';
}

function hash(value: string): number {
    let result = 0;
    for (const character of value) result = (result * 31 + character.charCodeAt(0)) >>> 0;
    return result;
}
