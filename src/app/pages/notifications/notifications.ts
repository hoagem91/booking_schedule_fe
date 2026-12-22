import { afterNextRender, Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificationItem } from '../../components/notifications/notification-item/notification-item';
import { apiResponseSucceeded } from '../../models/api-response.model';
import { NotificationPage } from '../../models/notification.model';
import { NotificationService } from '../../services/notification/notification.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [RouterLink, NotificationItem],
  templateUrl: './notifications.html',
  styleUrl: './notifications.css'
})
export class Notifications {
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ready = signal(false);
  private readonly retryVersion = signal(0);
  readonly result = signal<NotificationPage | null>(null);
  readonly page = signal(0);
  readonly unreadOnly = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly unreadCount = this.notifications.unreadCount;
  readonly pageSize = 20;

  constructor() {
    afterNextRender(() => this.ready.set(true));
    effect(onCleanup => {
      if (!this.ready()) return;
      const page = this.page();
      const unreadOnly = this.unreadOnly();
      this.notifications.revision();
      this.retryVersion();
      this.loading.set(true);
      this.error.set('');
      const request = this.notifications.list(page, this.pageSize, unreadOnly).subscribe({
        next: response => {
          const result = response.result;
          if (!apiResponseSucceeded(response) || !result || !Array.isArray(result.content)
            || !Number.isInteger(result.totalPages) || result.totalPages < 0) {
            this.error.set('Chưa thể tải danh sách thông báo. Vui lòng thử lại.');
          } else if (page > 0 && page >= result.totalPages) {
            this.page.set(Math.max(0, result.totalPages - 1));
          } else this.result.set(result);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Chưa thể tải danh sách thông báo. Vui lòng thử lại.');
          this.loading.set(false);
        }
      });
      onCleanup(() => request.unsubscribe());
    });
  }

  selectFilter(unreadOnly: boolean): void {
    if (this.unreadOnly() === unreadOnly) return;
    this.result.set(null);
    this.page.set(0);
    this.unreadOnly.set(unreadOnly);
    this.feedback.set('');
  }

  changePage(page: number): void {
    const result = this.result();
    if (this.loading() || !result || page < 0 || page >= result.totalPages) return;
    this.result.set(null);
    this.page.set(page);
    this.feedback.set('');
  }

  retry(): void { this.retryVersion.update(value => value + 1); }

  markAllRead(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.feedback.set('');
    this.error.set('');
    this.notifications.markAllRead().pipe(
      finalize(() => this.saving.set(false)), takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: response => {
        if (apiResponseSucceeded(response)) this.feedback.set('Đã đánh dấu tất cả thông báo là đã đọc.');
        else this.error.set('Chưa thể đánh dấu tất cả đã đọc. Vui lòng thử lại.');
      },
      error: () => this.error.set('Chưa thể đánh dấu tất cả đã đọc. Vui lòng thử lại.')
    });
  }
}