"use client";

import { PurchaseLoading } from "@/components/purchase/purchase-loading";
import { useWorkspace } from "@/components/workspace-provider";

export default function ActivePurchaseLoading() {
  const { data } = useWorkspace();
  return <PurchaseLoading hasPurchase={data.purchases.some(purchase => purchase.status === "active")} />;
}
