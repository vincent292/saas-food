"use client";

import { useEffect } from "react";
import { claimRecoveredCustomerOrder } from "@/lib/client/customer-account";
import { markOrderRecovered, readRecoverableOrders } from "@/lib/client/order-recovery";

export function RememberOrderRecovery({ orderId, requestId, terminal }: { orderId: string; requestId?: string | null; terminal: boolean }) {
  useEffect(() => {
    if (!requestId) return;
    const recovery = readRecoverableOrders().find(row => row.requestId === requestId);
    if (!recovery) return;

    void claimRecoveredCustomerOrder(orderId, recovery.recoveryKey)
      .catch(() => undefined)
      .finally(() => {
        try { markOrderRecovered(requestId, terminal); } catch { /* The private tracking link remains valid. */ }
      });
  }, [orderId, requestId, terminal]);

  return null;
}
