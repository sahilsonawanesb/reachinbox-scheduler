"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";

const tabs = [
  { href: "/dashboard/scheduled", label: "Scheduled Emails" },
  { href: "/dashboard/sent", label: "Sent Emails" },
];

export function DashboardTabs({ onCompose }: { onCompose: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex items-center justify-between border-b border-gray-100 px-6">
      <nav className="flex gap-6">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={clsx(
                "border-b-2 px-1 py-4 text-sm font-medium",
                active ? "border-brand-600 text-brand-600" : "border-transparent text-gray-500 hover:text-gray-700"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      <Button onClick={onCompose} size="sm" className="mb-2">
        <Plus className="h-4 w-4" />
        Compose New Email
      </Button>
    </div>
  );
}
