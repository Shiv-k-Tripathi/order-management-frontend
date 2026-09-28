# Frontend - Multi-Store Order Management System

A responsive web application built with **Next.js, React, TypeScript, Axios, and Socket.IO** for managing stores, products, orders, and real-time order notifications.

## 🚀 Tech Stack

* **Next.js** – React framework with App Router
* **React** – Component-based UI
* **TypeScript** – Static typing
* **Axios** – REST API communication
* **Socket.IO Client** – Real-time order notifications
* **React Hot Toast** – User notifications
* **Zustand** – State management, if configured
* **Tailwind CSS** – Styling, if configured

## 📁 Project Structure

```text
frontend/
├── public/
├── src/
│   ├── app/
│   │   ├── analytics/
│   │   ├── orders/
│   │   │   ├── create/
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── layout/
│   │   └── ui/
│   ├── lib/
│   │   ├── api.ts
│   │   └── socket.ts
│   ├── types/
│   │   └── order.ts
│   └── ...
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

*The structure above is illustrative. Keep the actual directory and file names from your repository.*

## ⚙️ Prerequisites

Make sure you have installed:

* Node.js 20.9 or later, subject to your Next.js version requirements
* npm
* Git
* The backend API running locally

## 🛠️ Installation

Clone the repository:

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
```

Navigate to the frontend directory:

```bash
cd full-stack-order-management/frontend
```

Install dependencies:

```bash
npm install
```

## 🔐 Environment Variables

Create a `.env.local` file inside the `frontend` directory.

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
```

| Variable                 | Description                  |
| ------------------------ | ---------------------------- |
| `NEXT_PUBLIC_API_URL`    | Backend REST API base URL    |
| `NEXT_PUBLIC_SOCKET_URL` | Backend Socket.IO server URL |

Adjust these values according to your backend configuration.

**Important:** Restart the Next.js development server after changing environment variables. Never put private secrets in `NEXT_PUBLIC_` variables because they are exposed to the browser.

## ▶️ Run the Application

Start the development server:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

Build for production:

```bash
npm run build
```

Start the production server:

```bash
npm run start
```

Run linting, if configured:

```bash
npm run lint
```

## ✨ Features

### 1. Order Management

* View orders in a centralized dashboard.
* Display order details, including store, products, quantities, total amount, and status.
* Support pagination and store-based filtering where configured.
* Update order statuses.
* Refresh order data after relevant changes.

### 2. Create Order

* Select a store.
* Select products and specify quantities.
* Submit an order to the backend.
* Associate the selected store with the order.
* Display success or error notifications.

### 3. Product Management

* Retrieve products from the backend API.
* Display product names and prices.
* Select products when creating an order.

Products are independent of stores during creation. Store association is made when an order is submitted.

### 4. Real-Time Notifications

Socket.IO provides real-time updates for order events.

Expected event flow:

1. Establish a connection to the backend Socket.IO server.
2. Join the relevant store room.
3. Listen for order creation and status update events.
4. Refresh or update the order list when events arrive.
5. Display notifications using toast messages.
6. Rejoin store rooms after reconnection.

The frontend and backend must use exactly matching event names and payload structures.

### 5. Analytics Dashboard

The Analytics page is intended to display order and sales metrics, subject to backend implementation.

Potential metrics include:

* Orders per day
* Revenue per store
* Top five selling products

### 6. Navigation

The application includes a sidebar navigation menu with:

* **Orders** – View and manage orders
* **Analytics** – View order and sales analytics

## 🔗 API Integration

The frontend communicates with the backend using Axios.

Example API client:

```typescript
// src/lib/api.ts

import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export default api;
```

### API Endpoints

These are the expected project endpoints; confirm the exact routes against the backend.

| Method | Endpoint             | Description         |
| ------ | -------------------- | ------------------- |
| GET    | `/stores`            | Retrieve stores     |
| POST   | `/stores`            | Create a store      |
| GET    | `/products`          | Retrieve products   |
| POST   | `/products`          | Create a product    |
| POST   | `/orders`            | Create an order     |
| GET    | `/orders`            | Retrieve orders     |
| PATCH  | `/orders/:id/status` | Update order status |

Example API request:

```typescript
const response = await api.get("/orders", {
  params: {
    page: 1,
    limit: 10,
  },
});

console.log(response.data);
```

Example order creation:

```typescript
const response = await api.post("/orders", {
  storeId: selectedStoreId,
  items: [
    {
      itemId: selectedProductId,
      qty: 2,
    },
  ],
});
```

## 🔌 Socket.IO Integration

The Socket.IO client is configured in:

```text
src/lib/socket.ts
```

Example connection setup:

```typescript
import { io } from "socket.io-client";

const socket = io(
  process.env.NEXT_PUBLIC_SOCKET_URL!,
  {
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  }
);

export default socket;
```

Example connection listener:

```typescript
socket.on("connect", () => {
  console.log("Socket connected:", socket.id);
});

socket.on("disconnect", (reason) => {
  console.log("Socket disconnected:", reason);
});

socket.on("connect_error", (error) => {
  console.error("Socket connection error:", error.message);
});
```

Join a store room after connecting:

```typescript
socket.on("connect", () => {
  socket.emit("store:join", storeId);
});
```

Use the exact event names implemented by the backend. Register event handlers in React effects and remove them during cleanup to prevent duplicate notifications.

## 📦 Order Types

Order-related TypeScript types are maintained under:

```text
src/types/order.ts
```

Example:

```typescript
export type OrderStatus =
  | "PLACED"
  | "PREPARING"
  | "COMPLETED";

export interface OrderItem {
  itemId: string;
  qty: number;
}

export interface Order {
  id: string;
  storeId: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
}
```

Adjust the interfaces to match the actual backend response and Prisma models.

## 🎨 User Interface

The frontend is designed to provide:

* Responsive page layouts
* Sidebar navigation
* Order status indicators
* Product and store selection
* Loading and error states
* Toast notifications
* Real-time order updates

## 🧪 Error Handling

The frontend should handle common API and connection errors, including:

* Backend unavailable
* Invalid form input
* Missing or invalid store/product IDs
* Failed order creation
* Failed status updates
* Socket disconnections

Display user-friendly messages and provide retry options where appropriate.

## 🔒 Security Considerations

* Keep private credentials on the backend.
* Do not expose secrets through `NEXT_PUBLIC_` environment variables.
* Validate user input on both frontend and backend.
* Enforce store access permissions on the backend.
* Do not rely on client-side store filtering as an authorization mechanism.

## 🚀 Production Deployment

Before deployment:

1. Configure the production API and Socket.IO URLs.
2. Set the required environment variables in the hosting platform.
3. Ensure the backend allows the deployed frontend origin through CORS.
4. Build and test the frontend.
5. Verify Socket.IO connectivity and reconnection behavior.
6. Confirm all required backend endpoints are accessible.

Build the application:

```bash
npm run build
```

Start the production server:

```bash
npm run start
```

The frontend can be deployed to platforms that support Next.js, such as Vercel or a Node.js hosting environment.

## 👨‍💻 Developer

**Shiv Kumar Tripathi**

Full Stack Developer

**Project:** Multi-Store Order Management System

**Repository:** `full-stack-order-management`

## 📄 License

This project was developed as part of a Full Stack Developer Assessment.
