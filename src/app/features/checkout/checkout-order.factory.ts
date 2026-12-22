
import type { Address } from '../../core/interfaces/address.interface';
import type { MangaProduct } from '../../core/interfaces/manga-product.interface';
import type {
  CreateOrderRequest,
  PaymentMethod,
} from '../../core/interfaces/order.interface';

export type CheckoutValidation =
  | { valid: true; request: CreateOrderRequest }
  | { valid: false; message: string; priceChanges?: MangaProduct[] };

export interface CheckoutLine {
  productId: string;
  quantity: number;
  /** The amount rendered in the customer's checkout when the submit action was dispatched. */
  expectedUnitPrice?: number;
  productTitle?: string;
}

export function preferredDeliveryAddress(addresses: Address[]): Address | null {
  return addresses.find((address) => address.isDefault) ?? addresses[0] ?? null;
}

export function createOrderRequest(
  userId: string,
  addressId: string,
  lines: CheckoutLine[],
  addresses: Address[],
  catalogue: MangaProduct[],
  method: PaymentMethod,
  deliveryCharge: number,
): CheckoutValidation {
  if (!lines.length) {
    return { valid: false, message: 'There are no manga volumes to check out.' };
  }

  const address = addresses.find(
    (item) => item.id === addressId && item.userId === userId,
  );

  if (!address) {
    return {
      valid: false,
      message: 'Choose a saved delivery address to continue.',
    };
  }

  // Combine duplicate product lines before validating stock.
  const quantities = new Map<string, number>();

  for (const line of lines) {
    if (!line.productId || !Number.isInteger(line.quantity) || line.quantity < 1) {
      return {
        valid: false,
        message: 'One or more product quantities are invalid.',
      };
    }

    const combinedQuantity =
      (quantities.get(line.productId) ?? 0) + line.quantity;

    if (combinedQuantity > 5) {
      return {
        valid: false,
        message: 'The quantity limit is 5 per product.',
      };
    }

    quantities.set(line.productId, combinedQuantity);
  }

  const currentById = new Map(
    catalogue.map((product) => [product.id, product]),
  );

  const orderItems = [];

  for (const [productId, quantity] of quantities) {
    const product = currentById.get(productId);

    if (!product) {
      return {
        valid: false,
        message: `${lines.find((line) => line.productId === productId)?.productTitle ?? productId} is no longer available. Please review your items before proceeding.`,
      };
    }

    if (product.isListed === false) {
      return { valid: false, message: `${product.title} is no longer available for purchase. Please review your items before proceeding.` };
    }

    if (
      !Number.isFinite(product.price) ||
      product.price <= 0 ||
      (product.originalPrice !== null &&
        (!Number.isFinite(product.originalPrice) ||
          product.originalPrice < product.price))
    ) {
      return {
        valid: false,
        message: `The current price for ${product.title} could not be verified.`,
      };
    }

    if (!Number.isInteger(product.stock) || product.stock < quantity) {
      return {
        valid: false,
        message: product.stock > 0
          ? `Only ${product.stock} ${product.stock === 1 ? 'copy is' : 'copies are'} available for ${product.title}.`
          : `${product.title} is out of stock.`,
      };
    }

    const presentedPrice = lines.find((line) => line.productId === productId)?.expectedUnitPrice;
    if (presentedPrice !== undefined && presentedPrice !== product.price) {
      return {
        valid: false,
        message: `The price for ${product.title} has changed. The updated total is shown below; confirm it before placing the order.`,
        priceChanges: [product],
      };
    }

    const originalUnitPrice = product.originalPrice ?? product.price;
    const unitDiscount = Math.max(0, originalUnitPrice - product.price);

    orderItems.push({
      productId: product.id,
      title: product.title,
      coverImage: product.coverImage,
      quantity,
      originalUnitPrice,
      unitDiscount,
      finalUnitPrice: product.price,
      lineSubtotal: originalUnitPrice * quantity,
      lineDiscount: unitDiscount * quantity,
      lineTotal: product.price * quantity,
    });
  }

  const subtotal = orderItems.reduce(
    (sum, item) => sum + item.lineSubtotal,
    0,
  );

  const discountTotal = orderItems.reduce(
    (sum, item) => sum + item.lineDiscount,
    0,
  );

  const safeDelivery =
    Number.isFinite(deliveryCharge) && deliveryCharge >= 0
      ? deliveryCharge
      : 0;

  return {
    valid: true,
    request: {
      userId,
      items: orderItems,
      subtotal,
      discountTotal,
      deliveryCharge: safeDelivery,
      total: subtotal - discountTotal + safeDelivery,
      deliveryAddress: {
        recipientName: address.recipientName,
        mobileNumber: address.mobileNumber,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2 || undefined,
        landmark: address.landmark || undefined,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
      },
      status: 'placed',
      payment:
        method === 'cod'
          ? { method: 'cod', status: 'pending' }
          : { method: 'upi', status: 'simulated_success' },
      cancellation: null,
    },
  };
}
