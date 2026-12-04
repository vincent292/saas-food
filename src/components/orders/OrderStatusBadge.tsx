import { Badge, type BadgeTone } from "@/components/ui/Badge";
import type { OrderStatus } from "@/types/order.types";
import type { BusinessType } from "@/types/restaurant.types";
import { orderStatusLabel } from "./orderPresentation";

export function OrderStatusBadge({ status, businessType }: { status: OrderStatus; businessType?: BusinessType }) {
  const tone: BadgeTone =
    status === "pending"
      ? "warning"
      : status === "accepted"
        ? "success"
        : status === "preparing"
          ? "warning"
          : status === "ready"
            ? "info"
            : status === "delivered"
              ? "neutral"
              : "danger";

  return (
    <Badge dot tone={tone}>
      {orderStatusLabel(status, businessType)}
    </Badge>
  );
}
