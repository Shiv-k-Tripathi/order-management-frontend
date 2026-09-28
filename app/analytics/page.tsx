
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import api from "@/src//lib/api";
import type { Order, OrderStatus } from "@/src/types/order";

// --------------------------------------------------
// Types
// --------------------------------------------------

interface Store {
  id: string;
  name: string;
  isActive: boolean;
}

interface OrdersResponse {
  success: boolean;
  message: string;
  data: Order[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
  };
}

interface StoresResponse {
  success: boolean;
  message: string;
  data: Store[];
}

interface OrdersPerDay {
  date: string;
  orders: number;
  revenue: number;
}

interface RevenuePerStore {
  storeId: string;
  storeName: string;
  orders: number;
  revenue: number;
}

interface TopSellingItem {
  itemId: string;
  name: string;
  quantitySold: number;
  revenue: number;
}

interface AnalyticsData {
  ordersPerDay: OrdersPerDay[];
  revenuePerStore: RevenuePerStore[];
  topSellingItems: TopSellingItem[];
}

interface AnalyticsResponse {
  success: boolean;
  message: string;
  data: AnalyticsData;
}

type DateFilter = "today" | "7days" | "30days";

// --------------------------------------------------
// Constants and helpers
// --------------------------------------------------

const STATUS_STYLES: Record<OrderStatus, string> = {
  PLACED: "bg-blue-50 text-blue-700 ring-blue-200",
  PREPARING: "bg-amber-50 text-amber-700 ring-amber-200",
  COMPLETED: "bg-green-50 text-green-700 ring-green-200",
};

const CURRENCY = (amount: number) =>
  `₹${amount?.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

function getDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDateLabel(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

function getFilterStartDate(filter: DateFilter): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);

  if (filter === "7days") {
    date.setDate(date.getDate() - 6);
  } else if (filter === "30days") {
    date.setDate(date.getDate() - 29);
  }

  return date;
}

// --------------------------------------------------
// Analytics page
// --------------------------------------------------

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData>({
    ordersPerDay: [],
    revenuePerStore: [],
    topSellingItems: [],
  });

  const [orders, setOrders] = useState<Order[]>([]);
  const [stores, setStores] = useState<Store[]>([]);

  const [filter, setFilter] = useState<DateFilter>("7days");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ------------------------------------------------
  // Load analytics, recent orders and stores
  // ------------------------------------------------

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [analyticsResponse, ordersResponse, storesResponse] =
        await Promise.all([
          api.get<AnalyticsResponse>("/analytics"),
          api.get<OrdersResponse>("/orders", {
            params: { page: 1, limit: 5 },
          }),
          api.get<StoresResponse>("/stores"),
        ]);

      const analyticsData = analyticsResponse.data.data;

      if (!analyticsResponse.data.success || !analyticsData) {
        throw new Error(
          analyticsResponse.data.message || "Analytics request failed"
        );
      }

      setAnalytics({
        ordersPerDay: analyticsData.ordersPerDay ?? [],
        revenuePerStore: analyticsData.revenuePerStore ?? [],
        topSellingItems: analyticsData.topSellingItems ?? [],
      });

      setOrders(ordersResponse.data.data ?? []);
      setStores(storesResponse.data.data ?? []);
    } catch (err) {
      console.error("Analytics loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load analytics. Please check the backend."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  // ------------------------------------------------
  // Store ID to store name mapping
  // ------------------------------------------------

  const storeById = useMemo(
    () =>
      Object.fromEntries(
        stores.map((store) => [store.id, store.name])
      ) as Record<string, string>,
    [stores]
  );

  // ------------------------------------------------
  // Filter daily analytics
  // ------------------------------------------------

  const filteredDailyAnalytics = useMemo(() => {
    const start = getFilterStartDate(filter);
    const end = new Date();
    end.setHours(0, 0, 0, 0);

    const startKey = getDateKey(start);
    const endKey = getDateKey(end);

    return analytics.ordersPerDay.filter(
      (day) => day.date >= startKey && day.date <= endKey
    );
  }, [analytics.ordersPerDay, filter]);

  // ------------------------------------------------
  // Overview metrics
  // ------------------------------------------------

  const stats = useMemo(() => {
    const totalOrders = filteredDailyAnalytics.reduce(
      (sum, day) => sum + Number(day.orders || 0),
      0
    );

    const totalRevenue = filteredDailyAnalytics.reduce(
      (sum, day) => sum + Number(day.revenue || 0),
      0
    );

    return {
      totalOrders,
      totalRevenue,
      averageOrderValue:
        totalOrders > 0 ? totalRevenue / totalOrders : 0,
    };
  }, [filteredDailyAnalytics]);

  // ------------------------------------------------
  // Build daily chart data
  // ------------------------------------------------

  const revenueByDay = useMemo(() => {
    const numberOfDays =
      filter === "today" ? 1 : filter === "7days" ? 7 : 30;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dailyMap = new Map(
      filteredDailyAnalytics.map((day) => [day.date, day])
    );

    return Array.from({ length: numberOfDays }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (numberOfDays - 1 - index));

      const key = getDateKey(date);
      const data = dailyMap.get(key);

      return {
        key,
        label: getDateLabel(date),
        totalOrders: Number(data?.orders ?? 0),
        totalRevenue: Number(data?.revenue ?? 0),
      };
    });
  }, [filteredDailyAnalytics, filter]);

  const maxDailyOrders = Math.max(
    ...revenueByDay.map((day) => day.totalOrders),
    1
  );

  const maxDailyRevenue = Math.max(
    ...revenueByDay.map((day) => day.totalRevenue),
    1
  );

  // ------------------------------------------------
  // Status breakdown from the five recent orders
  // ------------------------------------------------

  const recentStatusCounts = useMemo(
    () => ({
      PLACED: orders.filter((order) => order.status === "PLACED").length,
      PREPARING: orders.filter(
        (order) => order.status === "PREPARING"
      ).length,
      COMPLETED: orders.filter(
        (order) => order.status === "COMPLETED"
      ).length,
    }),
    [orders]
  );

  // ------------------------------------------------
  // Recent orders
  // ------------------------------------------------

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        )
        .slice(0, 5),
    [orders]
  );

  // ------------------------------------------------
  // Render
  // ------------------------------------------------

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-3 pb-8 pt-4 sm:space-y-6 sm:px-6 sm:pb-10 sm:pt-6 lg:px-8">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor orders, revenue, store performance and top-selling
            items.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as DateFilter)
            }
            aria-label="Analytics date range"
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="today">Today</option>
            <option value="7days">Last 7 days</option>
            <option value="30days">Last 30 days</option>
          </select>

          <button
            type="button"
            onClick={() => void loadAnalytics()}
            disabled={loading}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Loading..." : "↻ Refresh"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAnalytics()}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Loading */}
      {loading &&
        analytics.ordersPerDay.length === 0 &&
        analytics.revenuePerStore.length === 0 &&
        analytics.topSellingItems.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-16 text-center text-sm text-gray-500 shadow-sm">
          Loading analytics...
        </div>
      ) : (
        <>
          {/* Overview cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  Total Orders
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
                  ▤
                </span>
              </div>
              <p className="mt-4 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {stats.totalOrders.toLocaleString("en-IN")}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                Orders in selected period
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  Total Revenue
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-xl font-bold text-emerald-600">
                  ₹
                </span>
              </div>
              <p className="mt-4 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {CURRENCY(stats.totalRevenue)}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                Revenue in selected period
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  Average Order Value
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-xl text-violet-600">
                  ↗
                </span>
              </div>
              <p className="mt-4 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {CURRENCY(stats.averageOrderValue)}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                Revenue divided by orders
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  Stores with Orders
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-600">
                  ▣
                </span>
              </div>
              <p className="mt-4 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {analytics.revenuePerStore.length.toLocaleString("en-IN")}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                Stores in revenue report
              </p>
            </div>
          </section>

          {/* Orders per day and status */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {/* Orders per day */}
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm xl:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-gray-900">
                    Orders per day
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Daily order count for the selected period
                  </p>
                </div>
                <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700">
                  {stats.totalOrders} orders
                </span>
              </div>

              <div className="mt-7 overflow-x-auto border-b border-gray-100 pb-2">
                <div className="flex h-64 min-w-[600px] items-end gap-2 sm:min-w-0 sm:gap-2">
                  {revenueByDay.map((day) => {
                    const height =
                      day.totalOrders > 0
                        ? Math.max(
                          (day.totalOrders / maxDailyOrders) * 100,
                          3
                        )
                        : 0;

                    return (
                      <div
                        key={day.key}
                        title={`${day.label}: ${day.totalOrders} orders, ${CURRENCY(day.totalRevenue)}`}
                        className="group flex h-full min-w-0 flex-1 flex-col justify-end"
                      >
                        <div className="flex h-full items-end justify-center">
                          {day.totalOrders > 0 && (
                            <div
                              className="w-full max-w-10 rounded-t-md bg-blue-500 transition-colors group-hover:bg-blue-700"
                              style={{ height: `${height}%` }}
                            />
                          )}
                        </div>
                        <span className="mt-2 truncate text-center text-[10px] text-gray-400 sm:text-xs">
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">
                    Total orders
                  </p>
                  <p className="text-xl font-bold text-gray-900">
                    {stats.totalOrders.toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">
                    Total revenue
                  </p>
                  <p className="text-xl font-bold text-emerald-600">
                    {CURRENCY(stats.totalRevenue)}
                  </p>
                </div>
              </div>

              {stats.totalOrders === 0 && (
                <p className="mt-4 text-center text-sm text-gray-400">
                  No orders found for this period.
                </p>
              )}
            </div>

            {/* Recent-order status snapshot */}
            <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="font-semibold text-gray-900">
                Recent Order Status
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Status of the five latest orders
              </p>

              <div className="my-7 flex justify-center">
                <div
                  className="relative flex h-44 w-44 items-center justify-center rounded-full"
                  style={{
                    background:
                      orders.length === 0
                        ? "#e5e7eb"
                        : `conic-gradient(
                            #3b82f6 0% ${(recentStatusCounts.PLACED / orders.length) * 100}%,
                            #f59e0b ${(recentStatusCounts.PLACED / orders.length) * 100}% ${((recentStatusCounts.PLACED + recentStatusCounts.PREPARING) / orders.length) * 100}%,
                            #10b981 ${((recentStatusCounts.PLACED + recentStatusCounts.PREPARING) / orders.length) * 100}% 100%
                          )`,
                  }}
                >
                  <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-3xl font-bold text-gray-900">
                      {orders.length}
                    </span>
                    <span className="text-xs text-gray-500">
                      Recent orders
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {(
                  [
                    {
                      label: "Placed",
                      value: recentStatusCounts.PLACED,
                      color: "bg-blue-500",
                    },
                    {
                      label: "Preparing",
                      value: recentStatusCounts.PREPARING,
                      color: "bg-amber-500",
                    },
                    {
                      label: "Completed",
                      value: recentStatusCounts.COMPLETED,
                      color: "bg-emerald-500",
                    },
                  ] as const
                ).map((status) => (
                  <div key={status.label}>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${status.color}`}
                        />
                        <span className="text-gray-600">
                          {status.label}
                        </span>
                      </div>
                      <span className="font-semibold text-gray-900">
                        {status.value}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={`h-full rounded-full ${status.color}`}
                        style={{
                          width: `${orders.length
                            ? (status.value / orders.length) * 100
                            : 0
                            }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Revenue per store */}
          <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-5">
              <h2 className="font-semibold text-gray-900">
                Total Revenue per Store
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                All-time revenue grouped by store
              </p>
            </div>

            {analytics.revenuePerStore.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-400">
                No store revenue data available.
              </div>
            ) : (
              <div className="space-y-5">
                {analytics.revenuePerStore.map((store) => {
                  const maxStoreRevenue = Math.max(
                    ...analytics.revenuePerStore.map(
                      (item) => Number(item.revenue || 0)
                    ),
                    1
                  );

                  return (
                    <div key={store.storeId}>
                      <div className="mb-2 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-gray-800">
                            {store.storeName ||
                              storeById[store.storeId] ||
                              store.storeId}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {Number(store.orders || 0).toLocaleString("en-IN")} orders
                          </p>
                        </div>

                        <p className="shrink-0 text-sm font-semibold text-gray-900">
                          {CURRENCY(Number(store.revenue || 0))}
                        </p>
                      </div>

                      <div className="h-2.5 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{
                            width: `${(Number(store.revenue || 0) / maxStoreRevenue) * 100
                              }%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Top five selling items */}
          <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-5">
              <h2 className="font-semibold text-gray-900">
                Top 5 Selling Items
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Ranked by total quantity sold
              </p>
            </div>

            {analytics.topSellingItems.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-400">
                No sales data available.
              </div>
            ) : (
              <div className="space-y-4">
                {analytics.topSellingItems.map((item, index) => {
                  const maxQuantity = Math.max(
                    ...analytics.topSellingItems.map(
                      (product) => Number(product.quantitySold || 0)
                    ),
                    1
                  );
                  console.log('item ::', item.name)
                  return (
                    <div key={item.itemId} className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                        #{index + 1}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="truncate text-sm font-medium text-gray-800">
                            {item.name}
                          </p>

                          <span className="text-sm font-semibold text-gray-900">
                            {Number(item.quantitySold || 0).toLocaleString("en-IN")} sold
                          </span>
                        </div>

                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                          <div
                            className="h-full rounded-full bg-blue-500 transition-all"
                            style={{
                              width: `${(Number(item.quantitySold || 0) / maxQuantity) * 100
                                }%`,
                            }}
                          />
                        </div>

                        <p className="mt-1 text-xs text-gray-500">
                          Revenue: {CURRENCY(Number(item.revenue || 0))}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent orders */}
          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-semibold text-gray-900">
                  Recent Orders
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Latest five orders
                </p>
              </div>

              <Link
                href="/orders"
                className="text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                View all orders →
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="p-12 text-center">
                <p className="font-medium text-gray-700">
                  No recent orders
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Orders will appear here when created.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">
                        Order ID
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        Store
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        Items
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        Amount
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        Status
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        Created
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {recentOrders.map((order) => (
                      <tr
                        key={order.id}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-5 py-4 font-mono text-xs text-gray-600">
                          {order.id.slice(-8)}
                        </td>

                        <td className="px-5 py-4 text-gray-700">
                          {storeById[order.storeId] ||
                            order.storeId ||
                            "Unknown Store"}
                        </td>

                        <td className="px-5 py-4 text-gray-700">
                          {order.items.reduce(
                            (sum, item) => sum + item.qty,
                            0
                          )}
                        </td>

                        <td className="px-5 py-4 font-semibold text-gray-900">
                          {CURRENCY(order.totalAmount)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${STATUS_STYLES[order.status]
                              }`}
                          >
                            {order.status}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-xs text-gray-500">
                          {new Date(order.createdAt).toLocaleString(
                            "en-IN"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Data notes */}
          <p className="text-xs leading-5 text-gray-400">
            Daily orders and revenue use the selected date range.
            Store revenue and top-selling items are all-time aggregation
            results from the analytics API. Recent order status counts
            represent only the five latest orders. Top-item revenue
            reflects the current product price because order items do
            not store a historical price snapshot.
          </p>
        </>
      )}
    </main>
  );
}