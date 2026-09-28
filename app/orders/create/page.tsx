"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import api from "@/src/lib/api";

interface Store {
  id: string;
  name: string;
  isActive: boolean;
}

interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  isActive: boolean;
}

interface ApiListResponse<T> {
  success: boolean;
  message: string;
  data: T[];
}

export default function CreateOrderPage() {
  const router = useRouter();

  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [storeId, setStoreId] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError("");

        const [storesResponse, productsResponse] = await Promise.all([
          api.get<ApiListResponse<Store>>("/stores"),
          api.get<ApiListResponse<Product>>("/products"),
        ]);
        console.log('storesResponse :::',storesResponse)

        setStores(
          storesResponse.data.data
        );

        setProducts(
          productsResponse.data.data.filter(
            (product) => product.isActive && product.stock > 0
          )
        );
      } catch (err) {
        console.error(err);

        setError(
          "Could not load stores and products. Please check that the backend is running."
        );
      } finally {
        setLoading(false);
      }
    }

    void loadData();
  }, []);

  const selectedProduct = useMemo(() => {
    return products.find((product) => product.id === productId);
  }, [products, productId]);

  const totalAmount = selectedProduct
    ? selectedProduct.price * quantity
    : 0;

  function handleProductChange(value: string) {
    setProductId(value);
    setQuantity(1);
    setError("");
  }

  function handleQuantityChange(value: string) {
    const newQuantity = Number(value);

    if (!selectedProduct) {
      setQuantity(newQuantity);
      return;
    }

    if (newQuantity > selectedProduct.stock) {
      setQuantity(selectedProduct.stock);
      return;
    }

    setQuantity(newQuantity);
  }

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");

    if (!storeId) {
      setError("Please select a store.");
      return;
    }

    if (!productId) {
      setError("Please select a product.");
      return;
    }

    if (!selectedProduct) {
      setError("Please select a valid product.");
      return;
    }

    if (quantity < 1) {
      setError("Quantity must be at least 1.");
      return;
    }

    if (quantity > selectedProduct.stock) {
      setError(
        `Only ${selectedProduct.stock} units of this product are available.`
      );
      return;
    }

    if (totalAmount <= 0) {
      setError("Total amount must be greater than zero.");
      return;
    }

    try {
      setSaving(true);

      await api.post("/orders", {
        storeId,
        items: [
          {
            itemId: productId,
            qty: quantity,
          },
        ],
        totalAmount,
      });

      router.push("/orders");
    } catch (err) {
      console.error(err);

      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message || "Failed to create order."
        );
      } else {
        setError("Failed to create order.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <button
          type="button"
          onClick={() => router.push("/orders")}
          className="mb-4 text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          ← Back to Orders
        </button>

        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          Create Order
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Select a store, product and quantity to create an order.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-gray-500">
            Loading stores and products...
          </p>
        </div>
      ) : (
        <form
          onSubmit={createOrder}
          className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          <div className="space-y-5">
            {/* Store */}
            <div>
              <label
                htmlFor="storeId"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Store
              </label>

              <select
                id="storeId"
                value={storeId}
                onChange={(event) => setStoreId(event.target.value)}
                required
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Select store</option>

                {stores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>

              {stores.length === 0 && (
                <p className="mt-1.5 text-xs text-red-500">
                  No active stores available.
                </p>
              )}
            </div>

            {/* Product */}
            <div>
              <label
                htmlFor="productId"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Product
              </label>

              <select
                id="productId"
                value={productId}
                onChange={(event) =>
                  handleProductChange(event.target.value)
                }
                required
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Select product</option>

                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} — ₹
                    {product.price.toLocaleString("en-IN")} (
                    {product.stock} available)
                  </option>
                ))}
              </select>

              {products.length === 0 && (
                <p className="mt-1.5 text-xs text-red-500">
                  No active products with stock are available.
                </p>
              )}
            </div>

            {/* Quantity */}
            <div>
              <label
                htmlFor="quantity"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Quantity
              </label>

              <input
                id="quantity"
                type="number"
                min="1"
                max={selectedProduct?.stock || undefined}
                value={quantity}
                onChange={(event) =>
                  handleQuantityChange(event.target.value)
                }
                required
                disabled={!selectedProduct}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              />

              {selectedProduct && (
                <p className="mt-1.5 text-xs text-gray-500">
                  Available stock: {selectedProduct.stock}
                </p>
              )}
            </div>

            {/* Order Summary */}
            <div className="rounded-xl bg-gray-50 p-5">
              <h2 className="text-sm font-semibold text-gray-900">
                Order Summary
              </h2>

              <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Product</span>
                  <span className="font-medium text-gray-900">
                    {selectedProduct?.name || "-"}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-gray-500">Price</span>
                  <span className="font-medium text-gray-900">
                    {selectedProduct
                      ? `₹${selectedProduct.price.toLocaleString("en-IN")}`
                      : "-"}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-gray-500">Quantity</span>
                  <span className="font-medium text-gray-900">
                    {selectedProduct ? quantity : "-"}
                  </span>
                </div>

                <div className="border-t border-gray-200 pt-3">
                  <div className="flex justify-between">
                    <span className="font-semibold text-gray-900">
                      Total Amount
                    </span>

                    <span className="text-xl font-bold text-blue-600">
                      ₹{totalAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
              <button
                type="button"
                onClick={() => router.push("/orders")}
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  saving ||
                  loading ||
                  stores.length === 0 ||
                  products.length === 0
                }
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Order"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}