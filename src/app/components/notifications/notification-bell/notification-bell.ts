import { afterNextRender, Component, DestroyRef, effect, ElementRef, HostListener, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { timer } from 'rxjs';
import { apiResponseSucceeded } from '../../../models/api-response.model';
import { PatientNotification } from '../../../models/notification.model';
import { NotificationService } from '../../../services/notification/notification.service';
import { NotificationItem } from '../notification-item/notification-item';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [RouterLink, NotificationItem],
  templateUrl: './notification-bell.html',
  styleUrl: './notification-bell.css'
})
export class NotificationBell {
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly opened = output<void>();
  readonly count = this.notifications.unreadCount;
  readonly isOpen = signal(false);
  readonly items = signal<PatientNotification[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  private readonly retryVersion = signal(0);

  constructor() {
    afterNextRender(() => {
      timer(0, 30000).pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.notifications.refreshUnread());
    });
    this.destroyRef.onDestroy(() => this.notifications.reset());

    effect(onCleanup => {
      if (!this.isOpen()) return;
      this.notifications.revision();
      this.retryVersion();
      this.loading.set(true);
      this.error.set('');
      const request = this.notifications.list(0, 5).subscribe({
        next: response => {
          if (apiResponseSucceeded(response) && Array.isArray(response.result?.content)) {
            this.items.set(response.result.content);
          } else this.error.set('Chưa thể tải thông báo. Vui lòng thử lại.');
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Chưa thể tải thông báo. Vui lòng thử lại.');
          this.loading.set(false);
        }
      });
      onCleanup(() => request.unsubscribe());
    });
  }

  toggle(): void {
    this.isOpen.update(value => !value);
    if (this.isOpen()) {
      this.opened.emit();
      this.notifications.refreshUnread(false);
    }
  }

  close(): void { this.isOpen.set(false); }
  retry(): void { this.retryVersion.update(value => value + 1); }

  @HostListener('document:click', ['$event'])
  onOutsideClick(event: MouseEvent): void {
    if (!this.element.nativeElement.contains(event.target as Node)) this.close();
  }

  @HostListener('keydown.escape', ['$event'])
  onEscape(event: KeyboardEvent): void {
    if (!this.isOpen()) return;
    this.close();
    this.element.nativeElement.querySelector<HTMLButtonElement>('.bell-button')?.focus();
    event.stopPropagation();
  }
}