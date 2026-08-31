import { Inbox } from "lucide-react";
import { ReactNode } from "react";

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-200 py-16 text-center">
      <Inbox className="h-8 w-8 text-gray-300" />
      <p className="font-medium text-gray-700">{title}</p>
      <p className="max-w-xs text-sm text-gray-400">{description}</p>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full rounded-lg bg-gray-100" />
      ))}
    </div>
  );
}

export function ErrorState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 py-10 text-center">
      <p className="text-sm text-red-600">{message}</p>
      {action}
    </div>
  );
}
