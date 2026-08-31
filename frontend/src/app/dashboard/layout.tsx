"use client";

import { useState } from "react";
import { Header } from "@/components/Header";
import { DashboardTabs } from "@/components/DashboardTabs";
import { ComposeModal } from "@/components/ComposeModal";
import { useAuth } from "@/lib/useAuth";
import { RefreshProvider, useRefresh } from "@/lib/refreshContext";

function DashboardInner({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [composeOpen, setComposeOpen] = useState(false);
  const { bump } = useRefresh();

  if (loading || !user) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">Loading…</div>;
  }

  return (
    <div className="min-h-screen">
      <Header user={user} />
      <DashboardTabs onCompose={() => setComposeOpen(true)} />
      <main className="p-6">{children}</main>
      <ComposeModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        onScheduled={() => {
          bump();
          setComposeOpen(false);
        }}
      />
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <RefreshProvider>
      <DashboardInner>{children}</DashboardInner>
    </RefreshProvider>
  );
}
