import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Observable, Subscription, tap } from 'rxjs';
import { ApiResponse, apiResponseSucceeded } from '../../models/api-response.model';
import {
  NotificationPage, NotificationReadAll, NotificationUnreadCount, PatientNotification
} from '../../models/notification.model';
import { BaseService } from '../base/base.service';

@Injectable({ providedIn: 'root' })
export class NotificationService extends BaseService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly countState = signal<number | null>(null);
  private readonly revisionState = signal(0);
  private countRequest?: Subscription;
  readonly unreadCount = this.countState.asReadonly();
  readonly revision = this.revisionState.asReadonly();

  constructor() {
    super();
    this.destroyRef.onDestroy(() => this.countRequest?.unsubscribe());
  }

  list(page = 0, size = 20, unreadOnly = false): Observable<ApiResponse<NotificationPage>> {
    return this.get<NotificationPage>('/api/notifications', { page, size, unreadOnly });
  }

  refreshUnread(reloadList = true): void {
    this.countRequest?.unsubscribe();
    this.countRequest = this.get<NotificationUnreadCount>('/api/notifications/unread-count').subscribe({
      next: response => {
        const count = response.result?.unreadCount;
        if (!apiResponseSucceeded(response) || !Number.isSafeInteger(count) || count! < 0) return;
        this.countState.set(count!);
        if (reloadList) this.revisionState.update(value => value + 1);
      }
    });
  }

  changed(): void {
    this.revisionState.update(value => value + 1);
    this.refreshUnread(false);
  }

  reset(): void {
    this.countRequest?.unsubscribe();
    this.countState.set(null);
    this.revisionState.update(value => value + 1);
  }

  markRead(id: number): Observable<ApiResponse<PatientNotification>> {
    const url = this.joinUrl(this.apiUrl, '/api/notifications', String(id), 'read');
    return this.http.patch<ApiResponse<PatientNotification>>(url, {}).pipe(
      this.handleResponse(false),
      tap(response => { if (apiResponseSucceeded(response)) this.changed(); })
    );
  }

  markAllRead(): Observable<ApiResponse<NotificationReadAll>> {
    const url = this.joinUrl(this.apiUrl, '/api/notifications/read-all');
    return this.http.patch<ApiResponse<NotificationReadAll>>(url, {}).pipe(
      this.handleResponse(false),
      tap(response => { if (apiResponseSucceeded(response)) this.changed(); })
    );
  }
}