import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { debounceTime, finalize, forkJoin, merge, Subscription, takeUntil } from 'rxjs';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { BaseListComponent } from '../../../components/base-list.component';
import { SettingTableComponent } from '../../../components/setting-table/setting-table.component';
import { ShareDateRange } from '../../../components/share-date-range/share-date-range';
import { ShareTableComponent } from '../../../components/share-table/share-table.component';
import { TableColumn } from '../../../components/share-table/share-table.interface';
import { Payment, PaymentPage, PaymentStatus, PaymentTransaction, TransactionStatus } from '../../../models/payment.model';
import { AuthService } from '../../../services/auth.service';
import { PaymentService } from '../../../services/payment.service';
import { clinicDate, paymentError, paymentLabels, validTxnRef } from '../../../utils/payment.utils';
import { NzTypographyComponent } from 'ng-zorro-antd/typography';
import { PaymentConstants } from '../../../constants/payments/payment.constants';

const STATUS_COLORS: Record<PaymentStatus | TransactionStatus, string> = {
  PENDING: 'gold',
  SUCCESS: 'green',
  FAILED: 'red',
  EXPIRED: 'red',
  REVIEW_REQUIRED: 'orange',
  REFUNDED: 'purple'
};

@Component({
  standalone: true,
  selector: 'app-management-payments',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    NzAlertModule,
    NzButtonModule,
    NzDescriptionsModule,
    NzDrawerModule,
    NzIconModule,
    NzInputModule,
    NzSelectModule,
    NzSpinModule,
    NzTableModule,
    NzTagModule,
    NzTooltipModule,
    NzTypographyModule,
    ShareTableComponent,
    SettingTableComponent,
    ShareDateRange,
    NzTypographyComponent
  ],
  templateUrl: './management-payments.html',
  styleUrl: './management-payments.css'
})
export class ManagementPayments extends BaseListComponent<Payment | PaymentTransaction> {
  private readonly api = inject(PaymentService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly generation = this.auth.sessionGeneration();

  private listRequest?: Subscription;
  private detailRequest?: Subscription;
  private refreshRequest?: Subscription;

  protected readonly mode = signal<'payments' | 'transactions'>('payments');
  protected readonly selected = signal<Payment | null>(null);
  protected readonly selectedTransaction = signal<PaymentTransaction | null>(null);
  protected readonly history = signal<PaymentPage<PaymentTransaction> | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly listError = signal('');
  protected readonly detailError = signal('');
  protected readonly feedback = signal('');
  protected readonly detailOpen = computed(() =>
    this.detailLoading() || !!this.selected() || !!this.selectedTransaction() || !!this.detailError()
  );

  protected readonly labels = paymentLabels;
  protected readonly clinicDate = clinicDate;
  protected readonly paymentStatuses: PaymentStatus[] = ['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'];
  protected readonly transactionStatuses: TransactionStatus[] = ['PENDING', 'SUCCESS', 'FAILED', 'EXPIRED', 'REVIEW_REQUIRED'];

  private readonly paymentColumns: TableColumn[] = [
    {
      title: 'Khoản thu / lịch hẹn',
      key: 'paymentCode',
      width: 210,
      minWidth: 180,
      align: 'left',
      visible: true,
      fixed: 'left',
      render: 'custom',
      allowCopy: true
    },
    {
      title: 'Bệnh nhân',
      key: 'patientName',
      width: 230,
      minWidth: 190,
      align: 'left',
      visible: true,
      render: 'custom'
    },
    {
      title: 'Số tiền',
      key: 'amount',
      width: 140,
      minWidth: 120,
      align: 'right',
      visible: true,
      render: 'text',
      pipeName: 'displayCurrency'
    },
    {
      title: 'Trạng thái',
      key: 'paymentStatus',
      filterKey:'paymentStatus',
      width: 180,
      minWidth: 150,
      align: 'center',
      visible: true,
      render: 'custom',
      filterOption: {
        allowFilter: true,
        filterMultiple: false,
        filterData: PaymentConstants.ListPaymentStatus
      }
    },
    {
      title: 'Ngày tạo',
      key: 'createdAt',
      width: 165,
      minWidth: 150,
      align: 'center',
      visible: true,
      render: 'custom'
    },
    {
      title: 'Chức năng',
      key: 'actions',
      width: 100,
      minWidth: 90,
      align: 'center',
      visible: true,
      fixed: 'right',
      render: 'actions'
    }
  ];

  private readonly transactionColumns: TableColumn[] = [
    {
      title: 'Mã giao dịch',
      key: 'txnRef',
      width: 210,
      minWidth: 180,
      align: 'left',
      visible: true,
      fixed: 'left',
      render: 'custom'
    },
    {
      title: 'ID khoản / lịch',
      key: 'paymentId',
      width: 160,
      minWidth: 140,
      align: 'left',
      visible: true,
      render: 'custom'
    },
    {
      title: 'Số tiền',
      key: 'amount',
      width: 140,
      minWidth: 120,
      align: 'right',
      visible: true,
      render: 'text',
      pipeName: 'displayCurrency'
    },
    {
      title: 'Trạng thái lần thử',
      key: 'status',
      width: 180,
      minWidth: 150,
      align: 'center',
      visible: true,
      render: 'custom'
    },
    {
      title: 'Trạng thái payOS',
      key: 'providerStatus',
      width: 150,
      minWidth: 130,
      align: 'center',
      visible: true,
      render: 'custom'
    },
    {
      title: 'Chức năng',
      key: 'actions',
      width: 100,
      minWidth: 90,
      align: 'center',
      visible: true,
      fixed: 'right',
      render: 'actions'
    }
  ];

  protected override tableColumns: TableColumn[] = this.paymentColumns;

  constructor() {
    super();
    this.pageSize = 20;
    this.searchForm = this.fb.group({
      keyword: [''],
      paymentStatus: [null as PaymentStatus | null],
      appointmentId: [null as number | null],
      dateRange: [null as Date[] | null],
      transactionStatus: [null as TransactionStatus | null],
      txnRef: [''],
      paymentId: [null as number | null]
    });

    if (this.route?.snapshot.queryParamMap.get('reviewRequired') === 'true') {
      this.mode.set('transactions');
      this.tableColumns = this.transactionColumns;
      this.searchForm.patchValue({ transactionStatus: 'REVIEW_REQUIRED' }, { emitEvent: false });
    }

    const cancel = () => {
      this.listRequest?.unsubscribe();
      this.detailRequest?.unsubscribe();
      this.refreshRequest?.unsubscribe();
    };
    this.destroyRef.onDestroy(cancel);
    effect(() => {
      if (!this.active()) {
        cancel();
        this.dataSource = [];
        this.total = 0;
        this.selected.set(null);
        this.selectedTransaction.set(null);
        this.history.set(null);
      }
    });
  }

  private active(): boolean {
    return !this.destroyRef.destroyed && this.auth.sessionGeneration() === this.generation;
  }

  protected statusColor(status: string): string {
    return STATUS_COLORS[status as PaymentStatus | TransactionStatus] || 'default';
  }

  protected statusLabel(status: string): string {
    return this.labels[status as PaymentStatus | TransactionStatus] || status;
  }

  protected override listenSearchFormChange(): void {
    super.listenSearchFormChange();
    merge(
      this.searchForm.controls['paymentStatus'].valueChanges,
      this.searchForm.controls['transactionStatus'].valueChanges,
      this.searchForm.controls['dateRange'].valueChanges
    )
      .pipe(debounceTime(0), takeUntil(this.unsubscribe))
      .subscribe(() => this.onBtnSearch());
  }

  protected onDateRangeChange(range: Date[] | null): void {
    this.searchForm.controls['dateRange'].setValue(range);
  }

  protected changeMode(mode: 'payments' | 'transactions'): void {
    if (this.refreshing() || this.mode() === mode) return;
    this.mode.set(mode);
    this.closeDetail();
    this.tableColumns = mode === 'payments' ? this.paymentColumns : this.transactionColumns;
    this.processColumns();
    this.calculateTableScrollXByColumns();
    this.onBtnSearch();
  }

  protected needsReview(): void {
    if (this.refreshing()) return;
    this.searchForm.patchValue({
      transactionStatus: 'REVIEW_REQUIRED',
      paymentId: null,
      txnRef: ''
    }, { emitEvent: false });
    if (this.mode() !== 'transactions') {
      this.mode.set('transactions');
      this.tableColumns = this.transactionColumns;
      this.processColumns();
      this.calculateTableScrollXByColumns();
    }
    this.closeDetail();
    this.onBtnSearch();
  }

  override loadData(): void {
    if (!this.active()) return;
    this.listError.set('');
    const value = this.searchForm.getRawValue();
    const keyword = (value.keyword ?? '').trim();
    const txnRef = (value.txnRef ?? '').trim();
    const appointmentId = value.appointmentId !== null && value.appointmentId !== '' ? Number(value.appointmentId) : null;
    const paymentId = value.paymentId !== null && value.paymentId !== '' ? Number(value.paymentId) : null;

    if (this.mode() === 'payments') {
      if (keyword.length > 100) {
        this.listError.set('Từ khóa tối đa 100 ký tự.');
        return;
      }
      if (appointmentId != null && (!Number.isSafeInteger(appointmentId) || appointmentId <= 0)) {
        this.listError.set('ID lịch hẹn phải là số nguyên dương.');
        return;
      }
    } else {
      if (paymentId != null && (!Number.isSafeInteger(paymentId) || paymentId <= 0)) {
        this.listError.set('ID khoản thu phải là số nguyên dương.');
        return;
      }
      if (txnRef && !validTxnRef(txnRef)) {
        this.listError.set('Mã giao dịch payOS phải là mã số chính xác.');
        return;
      }
    }

    this.listRequest?.unsubscribe();
    this.isLoadingDataSource.set(true);
    const page = this.currentPage - 1;

    if (this.mode() === 'payments') {
      const [from, to] = Array.isArray(value.dateRange) ? value.dateRange : [];
      this.listRequest = this.api.searchPayments({
        paymentMethod: 'PAYOS',
        paymentStatus: value.paymentStatus || undefined,
        keyword: keyword || undefined,
        fromDate: from ? this.formatDate(from) : undefined,
        toDate: to ? this.formatDate(to) : undefined,
        appointmentId: appointmentId ?? undefined
      }, page, this.pageSize)
        .pipe(takeUntil(this.unsubscribe), finalize(() => this.isLoadingDataSource.set(false)))
        .subscribe({
          next: result => {
            if (this.active()) {
              this.dataSource = result.content;
              this.total = result.totalElements;
            }
          },
          error: error => {
            if (this.active()) {
              this.dataSource = [];
              this.total = 0;
              this.listError.set(paymentError(error));
            }
          }
        });
    } else {
      this.listRequest = this.api.searchTransactions({
        provider: 'PAYOS',
        status: value.transactionStatus || undefined,
        paymentId: paymentId ?? undefined,
        txnRef: txnRef || undefined
      }, page, this.pageSize)
        .pipe(takeUntil(this.unsubscribe), finalize(() => this.isLoadingDataSource.set(false)))
        .subscribe({
          next: result => {
            if (this.active()) {
              this.dataSource = result.content;
              this.total = result.totalElements;
            }
          },
          error: error => {
            if (this.active()) {
              this.dataSource = [];
              this.total = 0;
              this.listError.set(paymentError(error));
            }
          }
        });
    }
  }

  private formatDate(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  protected openPayment(id: number): void {
    if (this.refreshing() || !this.active()) return;
    this.closeDetail();
    this.detailLoading.set(true);
    this.fetchPayment(id);
  }

  private fetchPayment(id: number, historyPage = 0): void {
    this.detailRequest?.unsubscribe();
    this.detailLoading.set(true);
    this.detailError.set('');
    this.detailRequest = forkJoin({
      payment: this.api.adminPayment(id),
      history: this.api.searchTransactions({ provider: 'PAYOS', paymentId: id }, historyPage)
    })
      .pipe(takeUntil(this.unsubscribe), finalize(() => this.detailLoading.set(false)))
      .subscribe({
        next: result => {
          if (this.active()) {
            this.selected.set(result.payment);
            this.history.set(result.history);
          }
        },
        error: error => {
          if (this.active()) this.detailError.set(paymentError(error));
        }
      });
  }

  protected openTransaction(txnRef: string): void {
    if (this.refreshing() || !this.active()) return;
    this.closeDetail();
    this.fetchTransaction(txnRef);
  }

  private fetchTransaction(txnRef: string): void {
    this.detailRequest?.unsubscribe();
    this.detailLoading.set(true);
    this.detailError.set('');
    this.detailRequest = this.api.adminTransaction(txnRef)
      .pipe(takeUntil(this.unsubscribe))
      .subscribe({
        next: transaction => {
          if (!this.active()) return;
          this.selectedTransaction.set(transaction);
          this.fetchPayment(transaction.paymentId);
        },
        error: error => {
          if (this.active()) {
            this.detailLoading.set(false);
            this.detailError.set(paymentError(error));
          }
        }
      });
  }

  protected historyPage(page: number): void {
    if (this.selected() && !this.detailLoading() && !this.refreshing()) {
      this.fetchPayment(this.selected()!.id, page);
    }
  }

  protected refresh(txnRef: string): void {
    if (this.refreshing() || !this.active()) return;
    this.refreshing.set(true);
    this.detailError.set('');
    this.feedback.set('');
    this.refreshRequest = this.api.status(txnRef, true, true)
      .pipe(takeUntil(this.unsubscribe), finalize(() => this.refreshing.set(false)))
      .subscribe({
        next: result => {
          if (!this.active()) return;
          this.feedback.set(`Đã kiểm tra ${result.txnRef}: ${this.labels[result.status]}.`);
          // Refresh both the aggregate payment and the transaction history, even if status did not change.
          this.fetchTransaction(txnRef);
          this.loadData();
        },
        error: error => {
          if (this.active()) this.detailError.set(paymentError(error));
        }
      });
  }

  protected closeDetail(): void {
    if (this.refreshing()) return;
    this.detailRequest?.unsubscribe();
    this.selected.set(null);
    this.selectedTransaction.set(null);
    this.history.set(null);
    this.detailError.set('');
    this.feedback.set('');
    this.detailLoading.set(false);
  }

  protected clearFilters(): void {
    this.resetFilter();
    this.onBtnSearch();
  }
}
