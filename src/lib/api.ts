import axios from "axios";
import type {
  OrderStatus,
  OrdersResponse,
} from "@/src/types/order";

const api = axios.create({
  baseURL:
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

export const getOrders = async (
  page = 1,
  limit = 10,
  storeId?: string
): Promise<OrdersResponse> => {
  const response = await api.get<OrdersResponse>("/orders", {
    params: {
      page,
      limit,
      ...(storeId ? { store_id: storeId } : {}),
    },
  });

  return response.data;
};

export const updateOrderStatus = async (
  orderId: string,
  status: OrderStatus
) => {
  const response = await api.patch(
    `/orders/${orderId}/status`,
    { status }
  );

  return response.data;
};

export default api;