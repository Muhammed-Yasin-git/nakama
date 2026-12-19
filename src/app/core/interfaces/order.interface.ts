import type { OrderAddressSnapshot } from './address.interface';

export type PaymentMethod = 'cod' | 'upi';

/** UPI values are explicitly simulated; this prototype never records a real payment. */
export type PaymentStatus = 'pending' | 'simulated_success' | 'simulated_failure';
export type SimulatedUpiPaymentStatus = Extract<PaymentStatus, `simulated_${string}`>;

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type CancellableOrderStatus = Extract<OrderStatus, 'placed' | 'confirmed'>;

/** Price and product details captured at purchase time, independent of later catalogue edits. */
export interface OrderItemSnapshot {
  productId: string;
  title: string;
  coverImage: string | null;
  quantity: number;
  originalUnitPrice: number;
  unitDiscount: number;
  finalUnitPrice: number;
  lineSubtotal: number;
  lineDiscount: number;
  lineTotal: number;
}

export type OrderPayment =
  | { method: 'cod'; status: 'pending' }
  | { method: 'upi'; status: SimulatedUpiPaymentStatus };

export interface OrderCancellation {
  reason: string;
  cancelledAt: string;
}

/** Cancellation requires an explicit customer confirmation and a non-empty reason. */
export interface CancelOrderRequest {
  reason: string;
  confirmed: true;
}

export interface Order {
  /** JSON Server record identifier. */
  id: string;
  /** Customer-facing identifier, e.g. NK-20261217-001. */
  orderNumber: string;
  userId: string;
  items: OrderItemSnapshot[];
  /** Sum of original unit prices multiplied by quantities. */
  subtotal: number;
  /** Sum of all item discounts. */
  discountTotal: number;
  deliveryCharge: number;
  /** subtotal - discountTotal + deliveryCharge. */
  total: number;
  deliveryAddress: OrderAddressSnapshot;
  status: OrderStatus;
  payment: OrderPayment;
  cancellation: OrderCancellation | null;
  createdAt: string;
  updatedAt: string;
}

/** Payload for creating an order; identifiers and timestamps are assigned at creation. */
export type CreateOrderRequest = Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>;
