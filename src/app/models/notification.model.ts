export interface PatientNotification {
  id: number;
  userId: number;
  title: string;
  content: string;
  type: string | null;
  isRead: boolean;
  referenceId: number | null;
  createdAt: string;
}

export interface NotificationPage {
  content: PatientNotification[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface NotificationUnreadCount { unreadCount: number; }
export interface NotificationReadAll { updatedCount: number; }

export function notificationAppointmentRoute(item: PatientNotification): (string | number)[] | null {
  return item.type?.startsWith('APPOINTMENT_') && Number.isSafeInteger(item.referenceId) && item.referenceId! > 0
    ? ['/profile/appointments', item.referenceId!] : null;
}

export function notificationTypeLabel(type: string | null): string {
  switch (type) {
    case 'APPOINTMENT_CREATED': return 'Đặt lịch';
    case 'APPOINTMENT_CONFIRMED': return 'Xác nhận lịch';
    case 'APPOINTMENT_IN_PROGRESS': return 'Đang khám';
    case 'APPOINTMENT_COMPLETED': return 'Hoàn thành';
    case 'APPOINTMENT_CANCELLED': return 'Hủy lịch';
    case 'APPOINTMENT_NO_SHOW': return 'Vắng mặt';
    default: return 'Thông báo';
  }
}
export function notificationDisplayContent(item: PatientNotification): string {
  if (!item.type?.startsWith('APPOINTMENT_')) return item.content;
  const labels: Record<string, string> = {
    PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', IN_PROGRESS: 'Đang khám',
    COMPLETED: 'Đã hoàn thành', CANCELLED: 'Đã hủy', NO_SHOW: 'Không đến khám'
  };
  return item.content.replace(/:\s*(PENDING|CONFIRMED|IN_PROGRESS|COMPLETED|CANCELLED|NO_SHOW)\s*$/,
    (_match, status: string) => ': ' + labels[status]);
}