import clsx from "clsx";
import type { EmailStatus } from "@/lib/types";

const styles: Record<EmailStatus, string> = {
  PENDING: "bg-gray-100 text-gray-600",
  QUEUED: "bg-blue-100 text-blue-700",
  RATE_LIMITED: "bg-amber-100 text-amber-700",
  SENT: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
};

export function StatusBadge({ status }: { status: EmailStatus }) {
  return (
    <span className={clsx("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", styles[status])}>
      {status.replace("_", " ").toLowerCase()}
    </span>
  );
}
