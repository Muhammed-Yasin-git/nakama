import { createSelector } from '@ngrx/store';
import { ordersAdapter, ordersFeature } from './orders.reducer';

const entitySelectors = ordersAdapter.getSelectors();
export const selectOrdersState = ordersFeature.selectOrdersState;
export const selectOrdersStatus = ordersFeature.selectStatus;
export const selectOrdersError = ordersFeature.selectError;
export const selectActiveOrderId = ordersFeature.selectActiveOrderId;
export const selectOrderDetailStatus = ordersFeature.selectDetailStatus;
export const selectOrderDetailError = ordersFeature.selectDetailError;
export const selectCancellationBusy = ordersFeature.selectCancellationBusy;
export const selectCancellationError = ordersFeature.selectCancellationError;
export const selectCancellationSuccessId = ordersFeature.selectCancellationSuccessId;
export const selectOrderEntities = ordersFeature.selectEntities;
export const selectAllOrders = createSelector(selectOrdersState, entitySelectors.selectAll);
export const selectOrdersNewestFirst = createSelector(selectAllOrders, (orders) => [...orders].sort(
  (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt),
));
export const selectActiveOrder = createSelector(
  selectOrderEntities,
  selectActiveOrderId,
  (entities, id) => id ? entities[id] ?? null : null,
);
