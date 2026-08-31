export type EmailStatus = "PENDING" | "QUEUED" | "RATE_LIMITED" | "SENT" | "FAILED";

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

export interface Sender {
  id: string;
  fromEmail: string;
  smtpHost: string;
  smtpPort: number;
  maxPerHour: number;
}

export interface EmailJob {
  id: string;
  campaignId: string;
  senderId: string;
  sender: Sender;
  toEmail: string;
  subject: string;
  body: string;
  scheduledFor: string;
  status: EmailStatus;
  sentAt: string | null;
  lastError: string | null;
}

export interface Campaign {
  id: string;
  subject: string;
  body: string;
  startTime: string;
  delayMs: number;
}

export interface ScheduleResponse {
  campaign: Campaign;
  scheduledCount: number;
}

export interface ParseLeadsResponse {
  count: number;
  emails: string[];
}

export interface SlackStatus {
  connected: boolean;
  teamName: string | null;
}
