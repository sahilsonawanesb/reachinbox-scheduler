"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { api, API_BASE } from "@/lib/api";
import type { User } from "@/lib/types";

export function Header({ user }: { user: User }) {
  const router = useRouter();

  async function handleLogout() {
    await api.post("/auth/logout");
    router.replace("/");
  }

  return (
    <header className="flex items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
      <div className="flex items-center gap-2">
        <div className="h-8 w-8 rounded-lg bg-brand-600" />
        <span className="text-lg font-semibold text-gray-900">ReachInbox Scheduler</span>
      </div>

      <div className="flex items-center gap-4">
        <a
          href={`${API_BASE}/slack/connect`}
          className="text-sm font-medium text-gray-500 hover:text-brand-600"
        >
          Connect Slack
        </a>
        <div className="flex items-center gap-2">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt={user.name} className="h-8 w-8 rounded-full" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
              {user.name.charAt(0)}
            </div>
          )}
          <div className="hidden sm:block">
            <p className="text-sm font-medium leading-tight text-gray-900">{user.name}</p>
            <p className="text-xs leading-tight text-gray-400">{user.email}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          title="Logout"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
