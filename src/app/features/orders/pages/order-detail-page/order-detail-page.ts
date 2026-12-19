import { CurrencyPipe, DatePipe, UpperCasePipe } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import type { CancelOrderRequest, Order } from '../../../../core/interfaces/order.interface';
import { Footer } from '../../../../shared/components/footer/footer';
import { Navbar } from '../../../../shared/components/navbar/navbar';
import { OrdersActions } from '../../state/orders.actions';
import { selectActiveOrder, selectCancellationBusy, selectCancellationError, selectCancellationSuccessId, selectOrderDetailError, selectOrderDetailStatus } from '../../state/orders.selectors';

@Component({
  selector: 'app-order-detail-page',
  imports: [CurrencyPipe, DatePipe, UpperCasePipe, RouterLink, ReactiveFormsModule, Navbar, Footer],
  templateUrl: './order-detail-page.html',
  styleUrl: './order-detail-page.css',
})
export class OrderDetailPage implements OnInit {
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  readonly order = toSignal(this.store.select(selectActiveOrder), { initialValue: null as Order | null });
  readonly detailStatus = toSignal(this.store.select(selectOrderDetailStatus), { initialValue: 'idle' as const });
  readonly detailError = toSignal(this.store.select(selectOrderDetailError), { initialValue: null });
  readonly cancellationBusy = toSignal(this.store.select(selectCancellationBusy), { initialValue: false });
  readonly cancellationError = toSignal(this.store.select(selectCancellationError), { initialValue: null });
  readonly cancellationSuccessId = toSignal(this.store.select(selectCancellationSuccessId), { initialValue: null });
  readonly cancelDialogOpen = signal(false);
  readonly reviewCancellation = signal(false);
  readonly cancellationReason = this.formBuilder.nonNullable.control('', [Validators.required, Validators.maxLength(500)]);
  readonly canCancel = computed(() => {
    const status = this.order()?.status;
    return status === 'placed' || status === 'confirmed';
  });

  private readonly closeDialogAfterCancellation = effect(() => {
    const order = this.order();
    if (order && this.cancellationSuccessId() === order.id) {
      this.cancelDialogOpen.set(false);
      this.reviewCancellation.set(false);
      this.cancellationReason.reset('');
    }
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const orderId = params.get('id');
      if (orderId) this.store.dispatch(OrdersActions.detailRequested({ orderId }));
    });
  }

  retry(): void {
    const orderId = this.route.snapshot.paramMap.get('id');
    if (orderId) this.store.dispatch(OrdersActions.detailRequested({ orderId }));
  }

  paymentLabel(order: Order): string { return order.payment.method === 'cod' ? 'Cash on Delivery' : 'Demo UPI · Simulated'; }
  startCancellation(): void {
    if (!this.canCancel() || this.cancellationBusy()) return;
    this.store.dispatch(OrdersActions.feedbackCleared());
    this.cancellationReason.reset('');
    this.reviewCancellation.set(false);
    this.cancelDialogOpen.set(true);
  }
  continueCancellation(): void {
    if (!this.cancellationReason.value.trim()) {
      this.cancellationReason.setErrors({ required: true });
      this.cancellationReason.markAsTouched();
      return;
    }
    this.reviewCancellation.set(true);
  }
  confirmCancellation(): void {
    const order = this.order();
    const reason = this.cancellationReason.value.trim();
    if (!order || !this.canCancel() || !reason || !this.reviewCancellation() || this.cancellationBusy()) return;
    const request: CancelOrderRequest = { reason, confirmed: true };
    this.store.dispatch(OrdersActions.cancellationRequested({ orderId: order.id, request }));
  }
  closeCancellation(): void {
    if (this.cancellationBusy()) return;
    this.cancelDialogOpen.set(false);
    this.reviewCancellation.set(false);
    this.store.dispatch(OrdersActions.feedbackCleared());
  }
}
