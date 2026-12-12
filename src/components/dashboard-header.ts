import { appStore } from '../core/store';
import { StoreElement } from './base';

/** The date and clock at the top left; re-renders only when its layout or format settings change. */
export class DashboardHeader extends StoreElement {
    protected readonly observedChanges = ['settings.layout', 'settings.appearance'] as const;
    private clockTimer = 0;

    connectedCallback(): void {
        super.connectedCallback();
        this.scheduleTick();
        document.addEventListener('visibilitychange', this.onVisibility);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        window.clearTimeout(this.clockTimer);
        document.removeEventListener('visibilitychange', this.onVisibility);
    }

    /** Background tabs and sleep delay timers, so a tab coming back corrects the time at once. */
    private readonly onVisibility = (): void => {
        if (document.visibilityState !== 'visible') {
            window.clearTimeout(this.clockTimer);
            this.clockTimer = 0;
            return;
        }
        if (this.hidden) return;
        this.updateClock();
        this.scheduleTick();
    };

    protected render(): void {
        this.hidden = !appStore.state.settings.layout.showClock;
        if (this.hidden) {
            window.clearTimeout(this.clockTimer);
            this.clockTimer = 0;
            return;
        }
        if (!this.querySelector('.hero-time')) {
            this.innerHTML = '<p class="hero-date" id="date"></p><time class="hero-time" id="time">--:--</time>';
        }
        this.updateClock();
        this.scheduleTick();
    }

    /** Wakes up on the minute boundary instead of polling every second. */
    private scheduleTick(): void {
        window.clearTimeout(this.clockTimer);
        this.clockTimer = 0;
        if (this.hidden || document.visibilityState !== 'visible') return;
        const now = new Date();
        const delay = 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 20;
        this.clockTimer = window.setTimeout(() => {
            this.updateClock();
            this.scheduleTick();
        }, delay);
    }

    private updateClock(): void {
        const time = this.querySelector<HTMLTimeElement>('#time');
        const date = this.querySelector('#date');
        if (!time || !date) return;
        const now = new Date();
        const { clockFormat, dateFormat } = appStore.state.settings.appearance;
        time.dateTime = now.toISOString();
        time.textContent = now.toLocaleTimeString('zh-CN', {
            hour: '2-digit', minute: '2-digit', hour12: clockFormat === '12h'
        });
        date.textContent = formatDate(now, dateFormat);
    }
}

/** “10月12日 星期一” or “10/12 周一”. */
export function formatDate(date: Date, format: 'long' | 'short'): string {
    const weekday = date.toLocaleDateString('zh-CN', { weekday: format === 'long' ? 'long' : 'short' });
    const month = date.getMonth() + 1;
    return format === 'long'
        ? `${month}月${date.getDate()}日 ${weekday}`
        : `${month}/${date.getDate()} ${weekday}`;
}
