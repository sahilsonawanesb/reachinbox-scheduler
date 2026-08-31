import { Client } from "@elastic/elasticsearch";
import { env } from "@/config/env";

const es = new Client({ node: env.ELASTICSEARCH_URL });
export const EMAIL_INDEX = "emails";

export async function ensureIndex() {
  const exists = await es.indices.exists({ index: EMAIL_INDEX });
  if (!exists) {
    await es.indices.create({
      index: EMAIL_INDEX,
      mappings: {
        properties: {
          id: { type: "keyword" },
          toEmail: { type: "keyword" },
          subject: { type: "text" },
          body: { type: "text" },
          status: { type: "keyword" },
          scheduledFor: { type: "date" },
          sentAt: { type: "date" },
          campaignId: { type: "keyword" },
        },
      },
    });
  }
}

export async function indexEmailJob(job: {
  id: string;
  toEmail: string;
  subject: string;
  body: string;
  status: string;
  scheduledFor: Date;
  sentAt?: Date | null;
  campaignId: string;
}) {
  try {
    await es.index({
      index: EMAIL_INDEX,
      id: job.id,
      document: {
        id: job.id,
        toEmail: job.toEmail,
        subject: job.subject,
        body: job.body,
        status: job.status,
        scheduledFor: job.scheduledFor,
        sentAt: job.sentAt ?? null,
        campaignId: job.campaignId,
      },
    });
  } catch (err) {
    // Search indexing is best-effort - never let it block/crash the send pipeline
    console.error("Failed to index email in Elasticsearch:", err);
  }
}

export async function searchEmails(query: string, userId?: string) {
  const result = await es.search({
    index: EMAIL_INDEX,
    query: {
      multi_match: {
        query,
        fields: ["toEmail", "subject", "body"],
      },
    },
  });
  return result.hits.hits.map((h) => h._source);
}
