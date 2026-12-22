import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { apiResponseSucceeded } from '../../../models/api-response.model';
import { notificationAppointmentRoute, notificationDisplayContent, notificationTypeLabel, PatientNotification } from '../../../models/notification.model';
import { NotificationService } from '../../../services/notification/notification.service';

@Component({
  selector: 'app-notification-item',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './notification-item.html',
  styleUrl: './notification-item.css'
})
export class NotificationItem {
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly item = input.required<PatientNotification>();
  readonly opened = output<void>();
  readonly busy = signal(false);
  readonly error = signal('');
  readonly typeLabel = notificationTypeLabel;
  readonly displayContent = notificationDisplayContent;

  open(): void {
    if (this.busy()) return;
    const item = this.item();
    this.error.set('');
    if (item.isRead) {
      this.navigate(item);
      return;
    }
    this.busy.set(true);
    this.notifications.markRead(item.id).pipe(
      finalize(() => this.busy.set(false)), takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: response => {
        if (!apiResponseSucceeded(response)) {
          this.error.set('Chưa thể đánh dấu đã đọc. Vui lòng thử lại.');
          return;
        }
        this.navigate(item);
      },
      error: () => this.error.set('Chưa thể đánh dấu đã đọc. Vui lòng thử lại.')
    });
  }

  private navigate(item: PatientNotification): void {
    const route = notificationAppointmentRoute(item);
    if (route) {
      this.opened.emit();
      void this.router.navigate(route);
    }
  }
}