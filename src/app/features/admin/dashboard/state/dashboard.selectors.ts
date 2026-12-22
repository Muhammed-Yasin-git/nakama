import { createSelector } from '@ngrx/store';
import { calculateCollectedRevenue, calculateGrowth, countCustomersInRange, countOrdersInRange, aggregateRevenue, inventoryAlerts, recentOrders, statusDistribution } from '../utils/admin-dashboard.utils';
import { adminDashboardFeature } from './dashboard.reducer';

export const selectDashboardOrders = adminDashboardFeature.selectOrders;
export const selectDashboardProducts = adminDashboardFeature.selectProducts;
export const selectDashboardCustomers = adminDashboardFeature.selectCustomers;
export const selectDashboardStatus = adminDashboardFeature.selectStatus;
export const selectDashboardError = adminDashboardFeature.selectError;
export const selectDashboardRange = adminDashboardFeature.selectRange;
export const selectDashboardLastUpdatedAt = adminDashboardFeature.selectLastUpdatedAt;
export const selectDashboardHasData = createSelector(selectDashboardLastUpdatedAt, (updatedAt) => updatedAt !== null);
export const selectDashboardIsLoading = createSelector(selectDashboardStatus, (status) => status === 'loading');
export const selectDashboardIsRefreshing = createSelector(selectDashboardStatus, (status) => status === 'refreshing');

/** Derived values remain memoized and are never duplicated in NgRx state. */
export const selectDashboardViewModel = createSelector(
  selectDashboardOrders, selectDashboardProducts, selectDashboardCustomers, selectDashboardRange,
  (orders, products, customers, range) => {
    const collectedRevenue = calculateCollectedRevenue(orders, range.startDate, range.endDate);
    const ordersInRange = countOrdersInRange(orders, range);
    const customersInRange = countCustomersInRange(customers, range.startDate, range.endDate);
    const previousRevenue = range.comparisonStartDate && range.comparisonEndDate ? calculateCollectedRevenue(orders, range.comparisonStartDate, range.comparisonEndDate) : 0;
    const previousOrders = range.comparisonStartDate && range.comparisonEndDate ? countOrdersInRange(orders, { ...range, startDate: range.comparisonStartDate, endDate: range.comparisonEndDate }) : 0;
    const previousCustomers = range.comparisonStartDate && range.comparisonEndDate ? countCustomersInRange(customers, range.comparisonStartDate, range.comparisonEndDate) : 0;
    const alerts = inventoryAlerts(products);
    const validOrderDays = orders.map((order) => order.createdAt).filter((value) => !Number.isNaN(Date.parse(value))).map((value) => {
      const date = new Date(value);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }).sort();
    return {
      collectedRevenue,
      ordersInRange,
      customersInRange,
      totalProducts: products.length,
      revenueGrowth: calculateGrowth(collectedRevenue, previousRevenue, range.comparisonStartDate !== null),
      orderGrowth: calculateGrowth(ordersInRange, previousOrders, range.comparisonStartDate !== null),
      customerGrowth: calculateGrowth(customersInRange, previousCustomers, range.comparisonStartDate !== null),
      revenuePoints: aggregateRevenue(orders, range),
      revenueTimelineStart: range.startDate ?? validOrderDays[0] ?? null,
      revenueTimelineEnd: range.endDate ?? validOrderDays.at(-1) ?? null,
      statusCounts: statusDistribution(orders, range),
      recentOrders: recentOrders(orders, range),
      inventoryAlerts: alerts.items,
      inventoryAlertTotal: alerts.total,
    };
  },
);

