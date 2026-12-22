import { AppointmentEnumStatus } from '../../enum/appointment/appointment.enum';
import { PaymentStatus } from '../../management/models/payments.model';

export class PaymentConstants {
  public static readonly ListPaymentStatus: { text: string; value: PaymentStatus; color: string; }[] = [
    { text: 'Đang chờ', value: PaymentStatus.PENDING, color: 'orange' },
    { text: 'Thành công', value: PaymentStatus.SUCCESS, color: 'blue' },
    { text: 'Thất bại', value: PaymentStatus.FAILED, color: 'red' },
    { text: 'Quá hạn', value: PaymentStatus.EXPIRED, color: 'gray' },
    { text: 'Cần đối soát', value: PaymentStatus.REVIEW_REQUIRED, color: 'volcano' }
  ];
}
