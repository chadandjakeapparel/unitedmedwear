"use client";

import dynamic from "next/dynamic";

// The order tool reads a saved draft from browser storage on its first
// render, so it is rendered in the browser only.
export const GroupOrderLoader = dynamic(
  () => import("./group-order").then((module) => module.GroupOrder),
  {
    ssr: false,
    loading: () => <p className="order-loading mono">Loading the order form…</p>,
  },
);
