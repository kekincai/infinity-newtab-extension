import { backupService } from '../core/backup-service';
import { appStore } from '../core/store';
import { StoreElement } from './base';
import { notifyError } from './ui-layer';

const REMINDER_INTERVAL = 30 * 24 * 60 * 60 * 1000;

/** Monthly reminder, shown only once there is something worth backing up. */
export class BackupToast extends StoreElement {
    protected readonly observedChanges = ['lastBackupPrompt', 'nextBackupReminder', 'bookmarks', 'settings.layout'] as const;
    private busy = false;

    protected render(): void {
        const due = Date.now() - appStore.state.lastBackupPrompt >= REMINDER_INTERVAL;
        this.hidden = !due || Date.now() < (appStore.state.nextBackupReminder ?? 0) || !appStore.state.bookmarks.length || !appStore.state.settings.layout.backupReminder;
        if (this.hidden) {
            this.replaceChildren();
            return;
        }
        if (this.querySelector('.backup-toast')) return;
        this.innerHTML = `
            <div class="backup-toast glass-panel" role="status">
                <span>该备份书签了，导出一份更安心</span>
                <div class="backup-actions">
                    <button class="pill-button backup-later" type="button">稍后</button>
                    <button class="pill-button primary backup-now" type="button">立即导出</button>
                </div>
            </div>
        `;
        this.querySelector('.backup-now')?.addEventListener('click', () => void this.finish(true));
        this.querySelector('.backup-later')?.addEventListener('click', () => void this.finish(false));
    }

    private async finish(exportNow: boolean): Promise<void> {
        if (this.busy) return;
        this.busy = true;
        const active = this.querySelector<HTMLButtonElement>(exportNow ? '.backup-now' : '.backup-later');
        const buttons = [...this.querySelectorAll<HTMLButtonElement>('button')];
        buttons.forEach((button) => button.setAttribute('aria-disabled', 'true'));
        if (active) {
            active.classList.add('is-busy');
            active.setAttribute('aria-busy', 'true');
        }
        try {
            if (exportNow) await backupService.createBackup();
            else await appStore.snoozeBackup();
        } catch (error) {
            notifyError(error, '备份失败');
        } finally {
            this.busy = false;
            buttons.forEach((button) => button.removeAttribute('aria-disabled'));
            if (active) {
                active.classList.remove('is-busy');
                active.removeAttribute('aria-busy');
            }
        }
    }
}
