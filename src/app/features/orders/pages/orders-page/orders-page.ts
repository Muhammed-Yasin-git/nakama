import { CurrencyPipe, DatePipe, UpperCasePipe } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import type { Order } from '../../../../core/interfaces/order.interface';
import { Footer } from '../../../../shared/components/footer/footer';
import { Navbar } from '../../../../shared/components/navbar/navbar';
import { OrdersActions } from '../../state/orders.actions';
import { selectOrdersError, selectOrdersNewestFirst, selectOrdersStatus } from '../../state/orders.selectors';

@Component({
  selector: 'app-orders-page',
  imports: [CurrencyPipe, DatePipe, UpperCasePipe, RouterLink, Navbar, Footer],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.css',
})
export class OrdersPage implements OnInit {
  private readonly store = inject(Store);
  readonly orders = toSignal(this.store.select(selectOrdersNewestFirst), { initialValue: [] as Order[] });
  readonly status = toSignal(this.store.select(selectOrdersStatus), { initialValue: 'idle' as const });
  readonly error = toSignal(this.store.select(selectOrdersError), { initialValue: null });

  ngOnInit(): void { this.store.dispatch(OrdersActions.loadRequested()); }
  retry(): void { this.store.dispatch(OrdersActions.loadRequested()); }
  itemCount(order: Order): number { return order.items.reduce((total, item) => total + item.quantity, 0); }
  paymentLabel(order: Order): string {
    return order.payment.method === 'cod' ? 'Cash on Delivery' : 'Demo UPI · Simulated';
  }
}
