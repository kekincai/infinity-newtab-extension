import { type GlassRim, HdrRimLayer, MAX_RIMS } from './hdr-glass';
import { type OpticalShape, createRefractionMap, opticalShapeKey } from './liquid-optics';

const GLASS_SELECTOR = '[data-glass]';
/** Share of the physical rim bend that is applied; the full value smears small controls. */
const REFRACTION = 0.5;
/** Frost under the bend, in px of Gaussian deviation. */
const FROST = 1.2;
const SATURATION = 1.6;
/** How long rims keep being re-measured after the page changes, so fades and slides are followed. */
const SETTLE_MS = 700;

/** `rim` is undefined until first measured, null while the control cannot be seen. */
type Tracked = { shapeKey: string; glint: number; rim?: GlassRim | null };
type Filter = { id: string; element: SVGFilterElement; uses: number };

/**
 * Every `[data-glass]` control is its own piece of glass: an SVG filter sized
 * to it bends the backdrop at the rim, a light follows the pointer across it,
 * and on HDR screens a WebGPU layer draws the rim above SDR white.
 */
export class GlassSystem extends HTMLElement {
    private readonly defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    /** Filters by shape, removed again once no control has that shape. */
    private readonly filters = new Map<string, Filter>();
    private readonly tracked = new Map<HTMLElement, Tracked>();
    private readonly hdr = new HdrRimLayer(() => this.wake());
    private readonly resizeObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => this.refract(entry.target as HTMLElement));
        this.wake();
    });
    /** Added or removed controls are picked up here; class and visibility changes only re-measure. */
    private readonly mutationObserver = new MutationObserver((records) => {
        let scan = false;
        let moved = false;
        const includesGlass = (node: Node) => node instanceof Element && (node.matches(GLASS_SELECTOR) || node.querySelector(GLASS_SELECTOR));
        for (const record of records) {
            if (record.type === 'childList') {
                scan ||= [...record.addedNodes, ...record.removedNodes].some(includesGlass);
            } else if (record.target === document.body) {
                const reduced = document.body.classList.contains('reduce-transparency');
                if (reduced !== this.reducedTransparency) {
                    this.reducedTransparency = reduced;
                    if (reduced) this.clearFilters();
                    else this.tracked.forEach((_, element) => this.refract(element));
                }
                if (this.hdr.active) moved = true;
            } else if (this.hdr.active && !moved && (record.attributeName === 'hidden' || includesGlass(record.target))) {
                // Showing or hiding any element can move the glass around it without resizing it.
                moved = true;
            }
        }
        if (scan) this.scan();
        if (scan || moved) this.wake();
    });
    private listeners: AbortController | null = null;
    private stopWatchingDpr: (() => void) | null = null;
    private reducedTransparency = false;
    private hovered: HTMLElement | null = null;
    private pointer = { x: -1e4, y: -1e4 };
    private smoothPointer = { x: -1e4, y: -1e4 };
    /** True while some control still shows the pointer light; only then does a pointer move change the picture. */
    private lit = false;
    /** Until then every frame re-measures where the controls are. */
    private measureUntil = 0;
    private frame = 0;
    /** Time of the last tick, so the easing below covers the same ground per second at 60 Hz and at 120 Hz. */
    private lastTick = 0;
    private nextFilterId = 1;

    connectedCallback(): void {
        this.defs.classList.add('glass-filters');
        this.defs.setAttribute('aria-hidden', 'true');
        this.defs.innerHTML = '<defs></defs>';
        this.append(this.defs, this.hdr.canvas);
        this.reducedTransparency = document.body.classList.contains('reduce-transparency');
        this.hdr.connect();
        this.scan();
        this.watchDpr();
        this.mutationObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
        this.listeners = new AbortController();
        const { signal } = this.listeners;
        document.addEventListener('pointermove', this.onPointerMove, { passive: true, capture: true, signal });
        document.addEventListener('pointerdown', this.wake, { passive: true, capture: true, signal });
        document.addEventListener('pointerup', this.wake, { passive: true, capture: true, signal });
        document.addEventListener('pointerleave', this.onPointerLeave, { signal });
        // A dialog or menu opening or closing moves controls in and out of view; `open` changes no class.
        document.addEventListener('toggle', this.wake, { capture: true, signal });
        document.addEventListener('close', this.wake, { capture: true, signal });
        window.addEventListener('scroll', this.wake, { passive: true, capture: true, signal });
        window.addEventListener('resize', this.wake, { signal });
        this.wake();
    }

    disconnectedCallback(): void {
        this.resizeObserver.disconnect();
        this.mutationObserver.disconnect();
        this.stopWatchingDpr?.();
        this.stopWatchingDpr = null;
        this.listeners?.abort();
        this.listeners = null;
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.hdr.disconnect();
        this.filters.clear();
        this.tracked.clear();
    }

    /** Picks up glass controls added since the last look and forgets removed ones. */
    private scan(): void {
        document.querySelectorAll<HTMLElement>(GLASS_SELECTOR).forEach((element) => {
            if (this.tracked.has(element)) return;
            this.tracked.set(element, { shapeKey: '', glint: 0 });
            this.resizeObserver.observe(element);
            // The observer's first report comes a frame later; until then the control would have no bend.
            this.refract(element);
        });
        this.tracked.forEach((state, element) => {
            if (element.isConnected) return;
            this.tracked.delete(element);
            this.resizeObserver.unobserve(element);
            this.release(state.shapeKey);
        });
    }

    /** Points the control's backdrop at a filter built for its exact size and corner radius. */
    private refract(element: HTMLElement): void {
        if (document.body.classList.contains('reduce-transparency')) return;
        const state = this.tracked.get(element);
        const width = element.offsetWidth;
        const height = element.offsetHeight;
        if (!state || !width || !height) return;
        const radius = cornerRadius(getComputedStyle(element).borderTopLeftRadius, width, height);
        const shape = { width, height, radius };
        const key = opticalShapeKey(shape);
        if (state.shapeKey === key) return;
        const filter = this.filters.get(key) ?? this.createFilter(shape, key);
        filter.uses += 1;
        this.release(state.shapeKey);
        state.shapeKey = key;
        element.style.setProperty('--glass-backdrop', `url("#${filter.id}") saturate(${SATURATION}) brightness(1.04)`);
        element.dataset.glassFilter = filter.id;
    }

    private createFilter(shape: OpticalShape, key: string): Filter {
        const map = createRefractionMap(shape);
        const id = `glass-refraction-${this.nextFilterId++}`;
        const bend = Math.min(map.maximumDisplacement, shape.radius * 3) * REFRACTION;
        this.defs.firstElementChild!.insertAdjacentHTML('beforeend', `
            <filter id="${id}" color-interpolation-filters="sRGB" data-shape="${key}">
                <feGaussianBlur in="SourceGraphic" stdDeviation="${FROST}" result="frost"></feGaussianBlur>
                <feImage href="${map.displacement}" x="0" y="0" width="${shape.width}" height="${shape.height}" preserveAspectRatio="none" result="bend"></feImage>
                <feDisplacementMap in="frost" in2="bend" scale="${bend.toFixed(2)}" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>
            </filter>`);
        const filter = { id, element: this.defs.firstElementChild!.lastElementChild as SVGFilterElement, uses: 0 };
        this.filters.set(key, filter);
        return filter;
    }

    /** Drops a filter (and its displacement map) once no control uses its shape. */
    private release(key: string): void {
        const filter = key ? this.filters.get(key) : undefined;
        if (!filter) return;
        filter.uses -= 1;
        if (filter.uses > 0) return;
        filter.element.remove();
        this.filters.delete(key);
    }

    /** Drops all SVG refraction filters when transparency is disabled. */
    private clearFilters(): void {
        this.tracked.forEach((state, element) => {
            if (!state.shapeKey) return;
            this.release(state.shapeKey);
            state.shapeKey = '';
            element.style.removeProperty('--glass-backdrop');
            delete element.dataset.glassFilter;
        });
    }

    /** Rebuilds refraction maps when the window moves between displays with different pixel densities. */
    private watchDpr(): void {
        this.stopWatchingDpr?.();
        const media = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
        const onChange = () => {
            this.watchDpr();
            if (!this.reducedTransparency) this.tracked.forEach((_, element) => this.refract(element));
            this.wake();
        };
        media.addEventListener('change', onChange, { once: true });
        this.stopWatchingDpr = () => media.removeEventListener('change', onChange);
    }

    private readonly onPointerMove = (event: PointerEvent): void => {
        this.pointer = { x: event.clientX, y: event.clientY };
        const element = event.target instanceof Element ? event.target.closest<HTMLElement>(GLASS_SELECTOR) : null;
        if (element !== this.hovered) {
            this.hovered = element;
            if (this.smoothPointer.x < -1e3) this.smoothPointer = { ...this.pointer };
            // Hover can lift or scale a control, so its rim is measured again.
            this.wake();
        }
        if (element && !this.reducedTransparency) {
            // The CSS light under the pointer; :hover fades it in and out.
            const rect = element.getBoundingClientRect();
            element.style.setProperty('--glint-x', `${event.clientX - rect.left}px`);
            element.style.setProperty('--glint-y', `${event.clientY - rect.top}px`);
        }
        // Away from the glass the pointer lights nothing: the light just waits where the pointer is.
        if (element || this.lit) this.ease();
        else this.smoothPointer = { ...this.pointer };
    };

    private readonly onPointerLeave = (): void => {
        this.hovered = null;
        this.wake();
    };

    /** The layout may have changed: re-measure for a moment; the loop stops by itself once nothing moves. */
    private readonly wake = (): void => {
        if (!this.hdr.active) return;
        this.measureUntil = performance.now() + SETTLE_MS;
        this.ease();
    };

    /** Only the pointer moved: the light eases towards it over rims already measured. */
    private ease(): void {
        if (!this.hdr.active) return;
        if (!this.frame) this.frame = requestAnimationFrame(this.tick);
    }

    private readonly tick = (time: number): void => {
        this.frame = 0;
        if (!this.hdr.active) return;
        // The easing factors were tuned per 60 Hz frame; scale them to the time that has actually passed.
        const frames = this.lastTick ? Math.min(Math.max((time - this.lastTick) / (1000 / 60), 0), 6) : 1;
        this.lastTick = time;
        const follow = 1 - (1 - 0.35) ** frames;
        const fade = 1 - (1 - 0.2) ** frames;
        this.smoothPointer.x += (this.pointer.x - this.smoothPointer.x) * follow;
        this.smoothPointer.y += (this.pointer.y - this.smoothPointer.y) * follow;
        let moving = Math.abs(this.pointer.x - this.smoothPointer.x) + Math.abs(this.pointer.y - this.smoothPointer.y) > 0.5;
        const remeasure = time < this.measureUntil;
        const rims: GlassRim[] = [];
        let lit = false;
        this.tracked.forEach((state, element) => {
            const target = element === this.hovered ? 1 : 0;
            state.glint += (target - state.glint) * fade;
            if (Math.abs(target - state.glint) > 0.01) moving = true;
            else state.glint = target;
            lit ||= state.glint > 0;
            if (rims.length >= MAX_RIMS) return;
            if (remeasure || state.rim === undefined) state.rim = measure(element);
            if (state.rim) rims.push({ ...state.rim, glint: state.glint });
        });
        this.lit = lit;
        this.hdr.update(rims, this.smoothPointer);
        // Frames stop once nothing changes; the picture would only be drawn again the same.
        if (moving || remeasure) this.frame = requestAnimationFrame(this.tick);
        else this.lastTick = 0;
    };
}

/** Where the control is on screen and how visible it is; null when hidden, faded out or covered. */
function measure(element: HTMLElement): GlassRim | null {
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1 || rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth) return null;
    let opacity = 1;
    for (let node: Element | null = element; node && opacity > 0.02; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.visibility === 'hidden' || style.display === 'none') return null;
        opacity *= Number(style.opacity);
    }
    if (opacity <= 0.02) return null;
    // The rim layer sits above the home screen: a control even partly under a dropdown or banner gets no rim,
    // or the rim would be drawn over that panel. The centre and points near each corner are checked.
    const inset = Math.min(rect.width, rect.height) / 4;
    const points = [[rect.width / 2, rect.height / 2], [inset, inset], [rect.width - inset, inset], [inset, rect.height - inset], [rect.width - inset, rect.height - inset]];
    for (const [index, [x, y]] of points.entries()) {
        const top = document.elementFromPoint(rect.left + x, rect.top + y);
        // A corner off screen reports nothing; only the centre has to be on screen.
        if (!top && index > 0) continue;
        if (!top || !(element.contains(top) || top.contains(element))) return null;
    }
    // Scaled while pressed: the corner shrinks with the box.
    const scale = rect.width / Math.max(1, element.offsetWidth);
    const radius = cornerRadius(getComputedStyle(element).borderTopLeftRadius, element.offsetWidth, element.offsetHeight) * scale;
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height, radius, opacity, glint: 0 };
}

function cornerRadius(value: string, width: number, height: number): number {
    const radius = value.endsWith('%') ? Math.min(width, height) * Number.parseFloat(value) / 100 : Number.parseFloat(value) || 0;
    return Math.min(radius, width / 2, height / 2);
}
