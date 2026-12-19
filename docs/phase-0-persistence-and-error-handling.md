# Phase 0: persistence and error-handling rules

These rules describe the approved JSON Server prototype architecture. They do not imply that the future checkout, address, order, or NgRx features are implemented.

## Prototype data and ownership

- The root `db.json`, served by JSON Server on `localhost:3000`, remains the prototype source of truth for products and users. New address and order records will also be stored there in later phases.
- Address, order, cart, and wishlist data must be associated with the authenticated user's ID. JSON Server has no authorization, so `userId` filtering is a prototype convenience, not a security boundary.
- Future cart and wishlist persistence must use user-scoped storage keys. Ignore legacy unscoped cart/wishlist keys and leave them untouched; do not import, delete, or migrate their contents.
- Existing authentication session persistence remains the minimal `{ id, username, email }` local session. Never include password material in that session.
- The existing cart and wishlist services are not yet user-scoped. That behavior is intentionally unchanged in Phase 0 and must be corrected before multi-user demonstrations.

## Cart and product validation

- Product and stock values come from the JSON Server catalogue; do not synthesize availability.
- Enforce the maximum of five units per product and the lower of that maximum or available stock.
- Invalid, malformed, or unavailable browser storage must not be treated as a successful write. Retain usable in-memory state where possible and report mutation failure to the caller.

## Checkout, payment, and order persistence

- Delivery charge is centrally configured in `CHECKOUT_CONFIG.deliveryChargeInr`; the approved demo default is INR 0.
- Order subtotal is the sum of original unit prices multiplied by quantities. Discount total is the sum of applicable line discounts. Final total is `subtotal - discountTotal + deliveryCharge`.
- A JSON Server record `id` and a separate customer-facing `orderNumber` (for example `NK-20261217-001`) are both required.
- COD uses a pending payment status in this prototype. UPI may only use `simulated_success` or `simulated_failure`; never store or imply a real paid state.
- The UPI simulator must be deterministic and user-controlled so both outcomes can be demonstrated. A simulated failure creates no order and does not clear the cart.
- Clear the cart only after JSON Server confirms order creation. On order creation failure, retain the cart and surface an actionable error. Prevent duplicate submissions while a create request is pending.
- Cancellation is allowed without a time limit only while an order is `placed` or `confirmed`. Require a non-empty reason and explicit user confirmation; persist the cancellation result and timestamp.

## API and UI error handling

- Represent loading, empty, and failed states distinctly; an API failure must not masquerade as an empty collection.
- Keep user-visible data intact when a write fails. Do not optimistically clear cart, address, or order state before the server confirms the write.
- Keep error details useful to the user while avoiding exposure of credentials, hashes, or raw sensitive server responses.
- JSON Server and client-side checks are demo infrastructure only. They do not provide authorization, transactional guarantees, secure payment, or production-grade credential protection.
