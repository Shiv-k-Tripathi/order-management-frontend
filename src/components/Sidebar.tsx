"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col border-r bg-white transition-[width] duration-300 ${
        collapsed ? "w-16" : "w-64"
      }`}
    >
      <div className="flex h-16 items-center justify-between border-b px-3">
        {!collapsed && (
          <span className="font-semibold">Order Dashboard</span>
        )}

        <button
          onClick={() => setCollapsed((prev) => !prev)}
          className="rounded-md p-2 hover:bg-gray-100"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <Menu size={20} /> : <X size={20} />}
        </button>
      </div>

      <nav className="flex flex-col gap-2 p-2">
        <Link
          href="/orders"
          className="flex items-center gap-3 rounded-md p-3 hover:bg-gray-100"
        >
          <span>📦</span>
          {!collapsed && <span>Orders</span>}
        </Link>

        <Link
          href="/analytics"
          className="flex items-center gap-3 rounded-md p-3 hover:bg-gray-100"
        >
          <span>📊</span>
          {!collapsed && <span>Analytics</span>}
        </Link>
      </nav>
    </aside>
  );
}