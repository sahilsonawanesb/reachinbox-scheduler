"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { EmailJob } from "@/lib/types";
import { useRefresh } from "@/lib/refreshContext";

export function useEmailJobs(path: "/campaigns/scheduled" | "/campaigns/sent") {
  const [jobs, setJobs] = useState<EmailJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { version } = useRefresh();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get<EmailJob[]>(path)
      .then((data) => {
        if (!cancelled) setJobs(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Failed to load emails");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  return { jobs, loading, error };
}
