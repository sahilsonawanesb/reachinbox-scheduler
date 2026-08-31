"use client";

import { useState, useRef, useEffect } from "react";
import toast from "react-hot-toast";
import { UploadCloud } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Input, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { api, ApiError } from "@/lib/api";
import type { ParseLeadsResponse, ScheduleResponse, Sender } from "@/lib/types";

interface ComposeModalProps {
  open: boolean;
  onClose: () => void;
  onScheduled: () => void;
}

function nowLocalDatetimeValue() {
  const d = new Date(Date.now() + 5 * 60 * 1000); // default: 5 min from now
  d.setSeconds(0, 0);
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60 * 1000).toISOString().slice(0, 16);
}

export function ComposeModal({ open, onClose, onScheduled }: ComposeModalProps) {
  const [senders, setSenders] = useState<Sender[]>([]);
  const [senderId, setSenderId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [leadCount, setLeadCount] = useState<number | null>(null);
  const [parsing, setParsing] = useState(false);
  const [startTime, setStartTime] = useState(nowLocalDatetimeValue());
  const [delayMs, setDelayMs] = useState(2000);
  const [hourlyLimit, setHourlyLimit] = useState(50);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    api
      .get<Sender[]>("/senders")
      .then((s) => {
        setSenders(s);
        if (s.length && !senderId) setSenderId(s[0].id);
      })
      .catch(() => toast.error("Could not load senders"));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setParsing(true);
    setLeadCount(null);
    try {
      const form = new FormData();
      form.append("file", f);
      const res = await api.post<ParseLeadsResponse>("/campaigns/parse-leads", form);
      setLeadCount(res.count);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to parse file");
      setFile(null);
    } finally {
      setParsing(false);
    }
  }

  async function handleSubmit() {
    if (!senderId) return toast.error("Select a sender");
    if (!subject || !body) return toast.error("Subject and body are required");
    if (!file) return toast.error("Upload a CSV/text file of leads");

    setSubmitting(true);
    try {
      // Re-parse to get the actual email list to submit (kept in sync with the count shown)
      const form = new FormData();
      form.append("file", file);
      const parsed = await api.post<ParseLeadsResponse>("/campaigns/parse-leads", form);

      const res = await api.post<ScheduleResponse>("/campaigns", {
        subject,
        body,
        senderId,
        startTime: new Date(startTime).toISOString(),
        delayMs,
        hourlyLimit,
        recipients: parsed.emails,
      });

      toast.success(`Scheduled ${res.scheduledCount} emails`);
      onScheduled();
      resetAndClose();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to schedule campaign");
    } finally {
      setSubmitting(false);
    }
  }

  function resetAndClose() {
    setSubject("");
    setBody("");
    setFile(null);
    setLeadCount(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    onClose();
  }

  return (
    <Modal open={open} onClose={resetAndClose} title="Compose New Email">
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Sender</label>
          <select
            value={senderId}
            onChange={(e) => setSenderId(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            {senders.length === 0 && <option value="">No senders registered yet</option>}
            {senders.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fromEmail}
              </option>
            ))}
          </select>
        </div>

        <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Quick question about..." />
        <Textarea label="Body" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Hi {{firstName}}, ..." />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Leads file (CSV/text)</label>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-6 text-center hover:border-brand-400">
            <UploadCloud className="h-6 w-6 text-gray-400" />
            <span className="text-sm text-gray-500">{file ? file.name : "Click to upload .csv or .txt"}</span>
            <input ref={fileInputRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleFileChange} />
          </label>
          {parsing && <p className="mt-1 text-xs text-gray-400">Parsing file…</p>}
          {leadCount !== null && !parsing && (
            <p className="mt-1 text-xs font-medium text-brand-600">{leadCount} email address(es) detected</p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Start time</label>
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <Input
            label="Delay (ms)"
            type="number"
            min={0}
            value={delayMs}
            onChange={(e) => setDelayMs(Number(e.target.value))}
          />
          <Input
            label="Hourly limit"
            type="number"
            min={1}
            value={hourlyLimit}
            onChange={(e) => setHourlyLimit(Number(e.target.value))}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={resetAndClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} loading={submitting}>
            Schedule
          </Button>
        </div>
      </div>
    </Modal>
  );
}
