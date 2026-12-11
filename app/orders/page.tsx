"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/src/lib/api";
import type {
  Order,
  OrdersResponse,
  OrderStatus,
} from "@/src/types/order";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import socket from "@/src/lib/socket";

const STATUSES: OrderStatus[] = [
  "PLACED",
  "PREPARING",
  "COMPLETED",
];

const statusStyles: Record<OrderStatus, string> = {
  PLACED: "bg-blue-50 text-blue-700 ring-blue-200",
  PREPARING: "bg-amber-50 text-amber-700 ring-amber-200",
  COMPLETED: "bg-green-50 text-green-700 ring-green-200",
};

interface Store {
  id: string;
  name: string;
  isActive: boolean;
}

interface Product {
  id: string;
  name: string;
  price?: number;
}

interface ApiListResponse<T> {
  success: boolean;
  message: string;
  data: T[];
}

export default function OrdersPage() {
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [updatingId, setUpdatingId] = useState("");

  const [storeById, setStoreById] = useState<
    Record<string, string>
  >({});

  const [productById, setProductById] = useState<
    Record<string, string>
  >({});

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get<OrdersResponse>(
        "/orders",
        {
          params: {
            page,
            limit: 10,
          },
        }
      );
      console.log('response ::::', response)

      setOrders(response.data.data);

      setTotal(
        response.data.pagination.total
      );

      setTotalPages(
        Math.max(
          1,
          response.data.pagination.totalPages
        )
      );
    } catch (err) {
      console.error(
        "❌ Failed to load orders:",
        err
      );

      setError(
        "Could not load orders. Check that the backend is running."
      );
    } finally {
      setLoading(false);
    }
  }, [page]);


  const loadStores = useCallback(async () => {
    try {
      const response =
        await api.get<ApiListResponse<Store>>(
          "/stores"
        );
      // console.log(' loadStores response :::::', response)
      const stores =
        response.data.data ?? [];

      const map: Record<string, string> =
        {};

      stores.forEach((store) => {
        map[store.id] = store.name;
      });

      setStoreById(map);

      console.log(
        " Store map:",
        map
      );
    } catch (err) {
      console.error(
        "Failed to load stores:",
        err
      );
    }
  }, []);


  const loadProducts = useCallback(async () => {
    try {
      const response =
        await api.get<ApiListResponse<Product>>(
          "/products"
        );
      // console.log(' loadProducts response :::::', response)
      const products =
        response.data.data ?? [];

      const map: Record<string, string> =
        {};

      products.forEach((product) => {
        map[product.id] =
          product.name;
      });

      setProductById(map);

      console.log(
        "Product map:",
        map
      );
    } catch (err) {
      console.error(
        "Failed to load products:",
        err
      );
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    void loadStores();
    void loadProducts();
  }, [loadStores, loadProducts]);


  // Keep the latest loadOrders function available to socket handlers.
  const loadOrdersRef = useRef(loadOrders);

  useEffect(() => {
    loadOrdersRef.current = loadOrders;
  }, [loadOrders]);

  // Track the latest store IDs without repeatedly registering listeners.
  const storeIdsRef = useRef<string[]>([]);

  useEffect(() => {
    storeIdsRef.current = Object.keys(storeById);
  }, [storeById]);

  // Register socket connection, room and order listeners.
  useEffect(() => {
    console.log("Registering Socket.IO listeners");

    const joinStoreRooms = () => {
      const storeIds = storeIdsRef.current;

      console.log("Socket connected:", socket.id);
      console.log("Joining store rooms:", storeIds);

      storeIds.forEach((storeId) => {
        socket.emit("store:join", storeId);
      });
    };

    const handleConnect = () => {
      joinStoreRooms();
    };

    const handleDisconnect = (reason: string) => {
      console.log("Socket disconnected:", reason);
    };

    const handleConnectError = (error: Error) => {
      console.error("Socket connection error:", error);
    };

    const handleOrderCreated = (order: Order) => {
      console.log("NEW ORDER RECEIVED:", order);

      toast.success("New order received!", {
        duration: 4000,
        position: "top-right",
      });

      setNotice(`New order received: ${order.id}`);

      void loadOrdersRef.current();
    };

    const handleStatusUpdated = (order: Order) => {
      console.log("ORDER STATUS UPDATED:", order);

      if (!order?.id || !order?.status) {
        console.error("Invalid order status event:", order);
        return;
      }

      setOrders((prevOrders) =>
        prevOrders.map((existingOrder) =>
          existingOrder.id === order.id
            ? { ...existingOrder, ...order }
            : existingOrder
        )
      );

      setNotice(
        `Order ${order.id} status changed to ${order.status}`
      );

      toast.success(
        `Order status updated to ${order.status}`,
        {
          duration: 4000,
          position: "top-right",
        }
      );
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("order:created", handleOrderCreated);
    socket.on("order:statusUpdated", handleStatusUpdated);

    // Join rooms immediately if the socket is already connected.
    if (socket.connected) {
      joinStoreRooms();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("order:created", handleOrderCreated);
      socket.off("order:statusUpdated", handleStatusUpdated);

      console.log("Socket.IO listeners cleaned up");
    };
  }, []);


  useEffect(() => {
    loadOrdersRef.current = loadOrders;
  }, [loadOrders]);

  // Register socket listeners once

  // Keep the socket listeners registered once.
  useEffect(() => {
    console.log("Registering order notification listeners");

    // New order notification
    const handleOrderCreated = (order: Order) => {
      console.log("NEW ORDER RECEIVED:", order);

      toast.success("New order received!", {
        duration: 4000,
        position: "top-right",
      });

      setNotice(`New order received: ${order.id}`);

      // Refresh the list to include the new order.
      void loadOrdersRef.current();
    };

    // Order status notification
    const handleStatusUpdated = (order: Order) => {
      console.log("ORDER STATUS UPDATED:", order);

      // Update the existing order without another API request.
      setOrders((prevOrders) =>
        prevOrders.map((existingOrder) =>
          existingOrder.id === order.id
            ? { ...existingOrder, ...order }
            : existingOrder
        )
      );

      toast.success(
        `Order ${order.id} is now ${order.status}`,
        {
          duration: 4000,
          position: "top-right",
        }
      );

      setNotice(
        `Order ${order.id} status changed to ${order.status}`
      );
    };

    socket.on("order:created", handleOrderCreated);
    socket.on("order:statusUpdated", handleStatusUpdated);

    return () => {
      socket.off("order:created", handleOrderCreated);
      socket.off("order:statusUpdated", handleStatusUpdated);

      console.log("Order notification listeners removed");
    };
  }, []);
  // =========================================================
  // SEARCH
  // =========================================================

  const filteredOrders =
    orders.filter((order) => {
      const query =
        search.trim().toLowerCase();

      const storeName =
        storeById[
          order.storeId
        ]?.toLowerCase() ?? "";

      const productNames =
        order.items
          .map(
            (item) =>
              productById[
              item.itemId
              ] ?? ""
          )
          .join(" ")
          .toLowerCase();

      return (
        order.id
          .toLowerCase()
          .includes(query) ||
        order.storeId
          .toLowerCase()
          .includes(query) ||
        storeName.includes(query) ||
        productNames.includes(query) ||
        order.status
          .toLowerCase()
          .includes(query)
      );
    });

  // =========================================================
  // UPDATE STATUS
  // =========================================================


  async function updateStatus(
    orderId: string,
    status: OrderStatus
  ) {
    const previousOrder = orders.find(
      (order) => order.id === orderId
    );

    if (!previousOrder || previousOrder.status === status) {
      return;
    }

    setUpdatingId(orderId);
    setError("");
    setNotice("");

    try {
      const response = await api.patch(
        `/orders/${orderId}/status`,
        { status }
      );

      const updatedOrder: Order = response.data.data;

      if (!updatedOrder?.id || !updatedOrder?.status) {
        throw new Error("Invalid order response from server");
      }

      setOrders((prevOrders) =>
        prevOrders.map((order) =>
          order.id === orderId
            ? { ...order, ...updatedOrder }
            : order
        )
      );

      setNotice(
        `Order ${orderId} updated to ${updatedOrder.status}`
      );

      toast.success("Order status updated successfully!");
    } catch (err: unknown) {
      console.error("Update status error:", err);

      const message =
        (err as {
          response?: { data?: { message?: string } };
          message?: string;
        })?.response?.data?.message ??
        (err as { message?: string })?.message ??
        "Failed to update order status.";

      setError(message);

      // Restore the previous status in case of an optimistic update
      // or another local change.
      setOrders((prevOrders) =>
        prevOrders.map((order) =>
          order.id === orderId
            ? { ...order, status: previousOrder.status }
            : order
        )
      );

      toast.error(message);
    } finally {
      setUpdatingId("");
    }
  }

  // =========================================================
  // UI
  // =========================================================

  return (
    <div className="mx-auto max-w-7xl space-y-6">

      {/* HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Orders
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Create, track and manage customer orders.
          </p>
        </div>

        <button
          onClick={() =>
            router.push(
              "/orders/create"
            )
          }
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          + Create Order
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* NOTICE */}

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {notice}
        </div>
      )}

      {/* STATS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">
            Total orders
          </p>

          <p className="mt-2 text-3xl font-bold text-gray-900">
            {total}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">
            Placed on this page
          </p>

          <p className="mt-2 text-3xl font-bold text-blue-600">
            {
              orders.filter(
                (order) =>
                  order.status ===
                  "PLACED"
              ).length
            }
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">
            Completed on this page
          </p>

          <p className="mt-2 text-3xl font-bold text-green-600">
            {
              orders.filter(
                (order) =>
                  order.status ===
                  "COMPLETED"
              ).length
            }
          </p>
        </div>

      </div>

      {/* ORDERS */}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

        {/* SEARCH */}

        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">

          <div>
            <h2 className="font-semibold text-gray-900">
              All orders
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Showing {orders.length} of{" "}
              {total} orders
            </p>
          </div>

          <div className="flex gap-2">

            <input
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
              placeholder="Search order, store, product or status..."
              className="min-w-0 rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-80"
            />

            <button
              onClick={() =>
                void loadOrders()
              }
              disabled={loading}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Refresh
            </button>

          </div>

        </div>

        {/* TABLE */}

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading orders...
          </div>
        ) : filteredOrders.length ===
          0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-gray-700">
              No orders found
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Create an order or change your search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="w-full min-w-[950px] text-left text-sm">

              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">

                <tr>

                  <th className="px-5 py-4 font-semibold">
                    Order ID
                  </th>

                  <th className="px-5 py-4 font-semibold">
                    Store
                  </th>

                  <th className="px-5 py-4 font-semibold">
                    Products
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

                  <th className="px-5 py-4 font-semibold">
                    Update status
                  </th>

                </tr>

              </thead>

              <tbody className="divide-y divide-gray-100">

                {filteredOrders.map(
                  (order) => (

                    <tr
                      key={order.id}
                      className="hover:bg-gray-50"
                    >

                      {/* ORDER ID */}

                      <td className="px-5 py-4 font-mono text-xs text-gray-700">
                        {order.id}
                      </td>

                      {/* STORE */}

                      <td className="px-5 py-4 text-sm text-gray-700">

                        {order.storeId
                          ? storeById[
                          order.storeId
                          ] ??
                          order.storeId
                          : "-"}

                      </td>

                      {/* PRODUCTS */}

                      <td className="px-5 py-4">

                        <div className="space-y-2">

                          {order.items.map(
                            (item, index) => {

                              const productName =
                                productById[
                                item.itemId
                                ];

                              return (
                                <div
                                  key={`${item.itemId}-${index}`}
                                  className="flex items-center gap-2"
                                >

                                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-xs font-semibold text-blue-600">
                                    {item.qty}
                                  </div>

                                  <div>

                                    <p className="font-medium text-gray-900">
                                      {productName ??
                                        "Product not found"}
                                    </p>

                                    <p className="text-xs text-gray-400">
                                      ID:{" "}
                                      {item.itemId}
                                    </p>

                                  </div>

                                </div>
                              );
                            }
                          )}

                        </div>

                      </td>

                      {/* AMOUNT */}

                      <td className="px-5 py-4 font-semibold text-gray-900">
                        ₹
                        {Number(
                          order.totalAmount
                        ).toLocaleString(
                          "en-IN"
                        )}
                      </td>

                      {/* STATUS */}

                      <td className="px-5 py-4">

                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[order.status]}`}
                        >
                          {order.status}
                        </span>

                      </td>

                      {/* CREATED */}

                      <td className="px-5 py-4 text-xs text-gray-500">
                        {new Date(
                          order.createdAt
                        ).toLocaleString()}
                      </td>

                      {/* UPDATE */}

                      <td className="px-5 py-4">

                        <select
                          aria-label={`Update status for order ${order.id}`}
                          value={
                            order.status
                          }
                          disabled={
                            updatingId ===
                            order.id
                          }
                          onChange={(
                            event
                          ) =>
                            void updateStatus(
                              order.id,
                              event.target
                                .value as OrderStatus
                            )
                          }
                          className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-xs text-gray-700 outline-none focus:border-blue-500 disabled:opacity-50"
                        >

                          {STATUSES.map(
                            (status) => (
                              <option
                                key={
                                  status
                                }
                                value={
                                  status
                                }
                              >
                                {status}
                              </option>
                            )
                          )}

                        </select>

                        {updatingId ===
                          order.id && (
                            <span className="ml-2 text-xs text-gray-500">
                              Saving...
                            </span>
                          )}

                      </td>

                    </tr>
                  )
                )}

              </tbody>

            </table>

          </div>
        )}

        {/* PAGINATION */}

        <div className="flex items-center justify-between border-t border-gray-200 px-5 py-4">

          <span className="text-xs text-gray-500">
            Page {page} of{" "}
            {totalPages}
          </span>

          <div className="flex gap-2">

            <button
              disabled={
                page <= 1 ||
                loading
              }
              onClick={() =>
                setPage(
                  (current) =>
                    current - 1
                )
              }
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <button
              disabled={
                page >=
                totalPages ||
                loading
              }
              onClick={() =>
                setPage(
                  (current) =>
                    current + 1
                )
              }
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>

          </div>

        </div>

      </section>

    </div>
  );
}

