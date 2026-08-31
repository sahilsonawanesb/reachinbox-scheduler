# ReachInbox Email Scheduler

A full-stack email scheduling application that allows users to schedule bulk emails, manage sender accounts, monitor scheduled and sent emails, enforce rate limits, and receive Slack notifications.

The project is built as a monorepo containing a **Next.js frontend** and an **Express.js backend**.

---

## 🚀 Features

### Backend

* Schedule emails for a specific future date and time
* Persistent scheduling using PostgreSQL, Redis, and BullMQ
* Restart-safe scheduled email processing
* Idempotent job scheduling
* Per-sender hourly rate limiting
* Global hourly rate limiting
* Configurable worker concurrency
* Configurable minimum delay between emails
* Multiple sender accounts with round-robin selection
* Email sending using Nodemailer and Ethereal Email
* BullMQ worker for asynchronous email processing
* Bull Board dashboard for monitoring queues
* Google OAuth authentication
* Slack OAuth integration for notifications
* PostgreSQL persistence using Prisma
* Elasticsearch indexing and search

### Frontend

* Google login
* Protected dashboard
* Scheduled emails view
* Sent emails view
* Email compose modal
* CSV lead upload
* Live recipient count
* Schedule date and time selection
* Configurable delay between emails
* Hourly rate limit configuration
* Email status indicators
* Slack connection support
* Loading, empty, and error states
* Responsive UI built with Next.js and Tailwind CSS

---

# 🏗️ Architecture Overview

The application consists of the following components:

```text
┌─────────────────────┐
│     Next.js UI      │
│                     │
│ Login               │
│ Dashboard           │
│ Compose Email       │
│ Scheduled Emails    │
│ Sent Emails         │
└──────────┬──────────┘
           │ HTTP API
           ▼
┌─────────────────────┐
│   Express Backend   │
│                     │
│ Authentication      │
│ Campaign APIs       │
│ Sender Management   │
│ Slack OAuth         │
│ Search              │
└───────┬─────┬───────┘
        │     │
        │     │
        ▼     ▼
┌─────────────┐   ┌─────────────┐
│ PostgreSQL  │   │    Redis    │
│   Prisma    │   │   BullMQ    │
└─────────────┘   └──────┬──────┘
                         │
                         ▼
                 ┌───────────────┐
                 │ BullMQ Worker │
                 │               │
                 │ Rate Limiting │
                 │ Concurrency   │
                 │ Email Sending │
                 └───────┬───────┘
                         │
                         ▼
                 ┌───────────────┐
                 │  Ethereal SMTP│
                 │   Email Test  │
                 └───────────────┘
```

---

# 🛠️ Tech Stack

## Frontend

* Next.js
* TypeScript
* Tailwind CSS
* NextAuth
* React

## Backend

* Node.js
* Express.js
* TypeScript
* Prisma ORM
* PostgreSQL
* Redis
* BullMQ
* Nodemailer
* Passport / Google OAuth
* Slack OAuth
* Elasticsearch

## Infrastructure

* Docker Compose
* PostgreSQL
* Redis
* Elasticsearch

---

# 📁 Project Structure

```text
reachinbox-scheduler/
│
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   │
│   ├── src/
│   │   ├── config/
│   │   │   └── env.ts
│   │   │
│   │   ├── queue/
│   │   │   ├── connection.ts
│   │   │   └── emailQueue.ts
│   │   │
│   │   ├── workers/
│   │   │   ├── emailWorker.ts
│   │   │   └── reconcile.ts
│   │   │
│   │   ├── services/
│   │   │   ├── rateLimiter.ts
│   │   │   ├── emailService.ts
│   │   │   ├── slackService.ts
│   │   │   └── searchService.ts
│   │   │
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── slack.ts
│   │   │   ├── campaigns.ts
│   │   │   ├── senders.ts
│   │   │   └── search.ts
│   │   │
│   │   └── server.ts
│   │
│   └── package.json
│
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── page.tsx
│       │   └── dashboard/
│       │       ├── layout.tsx
│       │       ├── scheduled/
│       │       └── sent/
│       │
│       ├── components/
│       │   ├── Header.tsx
│       │   ├── DashboardTabs.tsx
│       │   ├── ComposeModal.tsx
│       │   ├── EmailTable.tsx
│       │   └── ui/
│       │
│       └── lib/
│           ├── api.ts
│           ├── types.ts
│           ├── useAuth.ts
│           ├── useEmailJobs.ts
│           └── refreshContext.tsx
│
└── docker-compose.yml
```

---

# ⚙️ Prerequisites

Before running the application, make sure the following are installed:

* Node.js 18 or higher
* npm
* Docker Desktop
* PostgreSQL (if not using Docker)
* Redis (if not using Docker)

---

# 🐳 Starting Infrastructure

The project uses Docker Compose to start required infrastructure services.

From the project root:

```bash
docker compose up -d
```

This starts the required services such as:

* PostgreSQL
* Redis
* Elasticsearch

To verify running containers:

```bash
docker ps
```

---

# 🔧 Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create an environment file:

```bash
cp .env.example .env
```

Update the required environment variables.

Run Prisma migration:

```bash
npx prisma migrate dev
```

Start the backend server:

```bash
npm run dev
```

The backend server should now be running on:

```text
http://localhost:4000
```

---

# 👷 Running the BullMQ Worker

The email worker must run separately from the Express server.

Open another terminal:

```bash
cd backend
```


Then run:

```bash
npm run dev:worker
```

The worker is responsible for:

* Processing scheduled email jobs
* Enforcing rate limits
* Managing concurrency
* Applying minimum delays between emails
* Sending emails through SMTP
* Updating email job status

---


Seed an Ethereal sender
In a third terminal: `npm run seed:ethereal -- 2` prints two sets of fake SMTP creds. Use VS Code's REST Client extension (or Postman/Thunder Client) to POST one to http://localhost:4000/senders — or just add a small seed script under prisma/seed.ts if you want it automatic on migrate.

# 🖥️ Running the Frontend

Open another terminal and navigate to the frontend:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

The frontend will be available at:

```text
http://localhost:3000
```

---

# 📧 Ethereal Email Setup

Ethereal Email is used for testing email functionality without sending emails to real inboxes.

Create an account at Ethereal Email and generate SMTP credentials.

Add the credentials to the backend `.env` file:

```env
ETHEREAL_HOST=smtp.ethereal.email
ETHEREAL_PORT=587

ETHEREAL_USER=your_ethereal_username
ETHEREAL_PASS=your_ethereal_password
```

You can then inspect sent emails using the Ethereal Email dashboard.

---

# 🔐 Environment Variables

Example backend environment configuration:

```env
# Server
PORT=4000
NODE_ENV=development

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/reachinbox

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Worker
WORKER_CONCURRENCY=5
MIN_DELAY_MS=1000

# Rate Limiting
MAX_EMAILS_PER_HOUR_PER_SENDER=100
MAX_EMAILS_PER_HOUR_GLOBAL=1000

# Authentication
JWT_SECRET=your_jwt_secret

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:4000/auth/google/callback

# Slack OAuth
SLACK_CLIENT_ID=your_slack_client_id
SLACK_CLIENT_SECRET=your_slack_client_secret
SLACK_REDIRECT_URI=http://localhost:4000/slack/callback

# Elasticsearch
ELASTICSEARCH_NODE=http://localhost:9200
```

Example frontend environment configuration:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

> Environment variables should never be committed to GitHub. Use `.env.example` files for documenting required variables.

---

# ⏰ How Email Scheduling Works

The application does **not use cron jobs**.

When a user schedules an email:

1. A record is created in PostgreSQL with:

```text
status = PENDING
```

2. A BullMQ job is created in Redis.

3. The job delay is calculated using:

```text
delay = sendAt - currentTime
```

4. BullMQ stores the delayed job in Redis.

5. When the scheduled time arrives, BullMQ moves the job to the worker.

6. The email worker processes the job.

7. The worker sends the email and updates the database status to:

```text
SENT
```

If sending fails, the job can be marked as failed and retried based on queue configuration.

---

# 💾 Persistence and Restart Safety

Scheduled emails remain persistent even if the Express server or worker is restarted.

This is achieved using:

* PostgreSQL for persistent email job data
* Redis for BullMQ delayed jobs

A scheduled email is stored in both:

```text
PostgreSQL → Source of truth
Redis/BullMQ → Job execution queue
```

On worker startup, a reconciliation process checks for:

```text
PENDING jobs in PostgreSQL
```

that are missing from Redis.

If Redis was cleared or a job is missing, the application re-adds the missing job to BullMQ.

This provides additional protection against queue data loss while keeping PostgreSQL as the source of truth.

---

# 🔁 Idempotency

Each scheduled email job uses a deterministic BullMQ `jobId`.

For example:

```text
jobId = database_email_job_uuid
```

This prevents duplicate jobs from being created when:

* The API request is retried
* The user accidentally submits twice
* A network retry occurs

The worker also checks the email status before sending.

If the status is already:

```text
SENT
```

the worker skips the email to prevent duplicate delivery.

---

# 🚦 Rate Limiting

The system implements rate limiting to control how many emails can be sent.

## Per-Sender Rate Limit

Each sender has an hourly limit.

A Redis key is maintained in the format:

```text
rate:{senderId}:{hour}
```

For example:

```text
rate:sender_123:2026-08-31T14
```

Redis atomically increments the counter.

If the limit is exceeded:

* The email is not sent immediately.
* The job is delayed until the next available time window.
* A Slack notification can be sent if Slack is connected.

Example configuration:

```env
MAX_EMAILS_PER_HOUR_PER_SENDER=100
```

---

# ⚡ Concurrency

BullMQ workers process jobs concurrently.

Worker concurrency is configured using:

```env
WORKER_CONCURRENCY=5
```

Conceptually:

```text
Worker
   │
   ├── Email Job 1
   ├── Email Job 2
   ├── Email Job 3
   ├── Email Job 4
   └── Email Job 5
```

The number of simultaneously processed jobs is controlled by the environment configuration.

---

# ⏳ Minimum Delay Between Emails

The system also supports a minimum delay between email sends.

Example:

```env
MIN_DELAY_MS=1000
```

This ensures the queue respects the configured sending pace and avoids sending emails too aggressively.

BullMQ's queue limiter is used to coordinate this behavior safely.

---

# 🔔 Slack Notifications

The application supports Slack integration using Slack OAuth.

Flow:

```text
User clicks Connect Slack
        ↓
Slack OAuth authorization
        ↓
Authorization code returned
        ↓
Backend exchanges code
        ↓
Webhook information stored in database
        ↓
Worker can send notifications
```

When a rate limit is reached:

* The application looks up the user's Slack integration.
* If a webhook exists, a notification is sent.
* If no Slack integration exists, the application continues without crashing.

Slack integrations can be reconnected without redeploying the application.

---

# 🔍 Search

Elasticsearch is used to index email jobs.

Email jobs are indexed when:

* A job is created
* A job status changes

This enables searching and filtering of email records efficiently.

---

# 📊 Queue Dashboard

Bull Board is integrated for monitoring BullMQ queues.

It provides visibility into:

* Waiting jobs
* Delayed jobs
* Active jobs
* Completed jobs
* Failed jobs

The dashboard is available at:

```text
http://localhost:4000/admin/queues
```

---

# 🔐 Authentication

The application supports Google OAuth login.

Authentication flow:

```text
User
  ↓
Click Login with Google
  ↓
Google OAuth
  ↓
Backend Callback
  ↓
User Created / Found
  ↓
JWT Cookie Created
  ↓
Redirect to Dashboard
```

The frontend dashboard is protected and requires authentication.

---

# 🧪 Testing the Application

## 1. Start infrastructure

```bash
docker compose up -d
```

## 2. Start backend

```bash
cd backend
npm install
npx prisma migrate dev
npm run dev
```

## 3. Start worker

In another terminal:

```bash
cd backend
npm run dev:worker
```

## 4. Start frontend

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

## 5. Open the application

```text
http://localhost:3000
```

---

# 🎥 Demo Flow

The demo should demonstrate the following:

### 1. Schedule Emails

* Login to the application
* Open the compose modal
* Enter subject and email content
* Upload or enter recipients
* Select a future date and time
* Create the scheduled email campaign

### 2. Scheduled Emails

Show the email jobs in the:

```text
Scheduled
```

dashboard tab.

### 3. Sent Emails

Wait for the scheduled time and show the jobs moving to:

```text
Sent
```

after successful processing.

### 4. Restart Scenario

Demonstrate persistence:

```text
1. Schedule an email for the future

2. Stop the backend or worker

3. Start the backend and worker again

4. Verify the scheduled job still exists

5. Wait for the scheduled time

6. Verify the email is sent
```

This demonstrates that scheduled jobs survive application restarts.

### 5. Rate Limiting (Bonus)

Schedule multiple emails and configure a low rate limit.

Demonstrate:

```text
Emails → Rate Limit Reached → Job Delayed → Next Window → Email Sent
```

---

# ⚠️ Assumptions, Shortcuts, and Trade-offs

### 1. Ethereal Email

Ethereal Email is used for development and testing.

In a production environment, a real provider such as AWS SES, SendGrid, or another transactional email provider should be used.

### 2. Redis Persistence

Redis is used by BullMQ for job processing and delayed jobs.

PostgreSQL remains the source of truth, and the reconciliation process helps restore pending jobs if Redis data is lost.

### 3. Elasticsearch

Elasticsearch adds search capability but also increases infrastructure complexity.

For smaller applications, PostgreSQL full-text search could be considered as a simpler alternative.

### 4. Rate Limiting

Rate limits are implemented using Redis because Redis provides atomic operations and supports multiple workers.

### 5. OAuth

Google and Slack OAuth require valid credentials and callback URLs configured in their respective developer dashboards.

### 6. Production Deployment

This project is designed primarily as an assignment implementation and development environment.

A production deployment should additionally consider:

* HTTPS
* Secure cookie configuration
* Secret management
* Database backups
* Redis persistence configuration
* Queue monitoring
* Logging and observability
* Horizontal worker scaling
* Production SMTP provider
* Retry and dead-letter queue strategies

---

# 📝 Assignment Requirements Coverage

## Backend Requirements

| Requirement        | Implementation                         |
| ------------------ | -------------------------------------- |
| Email Scheduler    | BullMQ delayed jobs                    |
| No Cron Scheduling | Delay calculated when job is created   |
| Persistence        | PostgreSQL + Redis                     |
| Restart Safety     | Startup reconciliation                 |
| Idempotency        | Deterministic BullMQ job IDs           |
| Rate Limiting      | Redis atomic counters                  |
| Per Sender Limits  | Supported                              |
| Global Limits      | Supported                              |
| Concurrency        | Configurable BullMQ worker concurrency |
| Email Delay        | BullMQ queue limiter                   |
| Multiple Senders   | Round-robin sender selection           |
| Queue Monitoring   | Bull Board                             |
| Email Service      | Nodemailer + Ethereal                  |
| Search             | Elasticsearch                          |
| Slack Integration  | Slack OAuth + webhook storage          |

## Frontend Requirements

| Requirement       | Implementation         |
| ----------------- | ---------------------- |
| Authentication    | Google OAuth           |
| Login Page        | Implemented            |
| Dashboard         | Implemented            |
| Scheduled Emails  | Implemented            |
| Sent Emails       | Implemented            |
| Compose Email     | Implemented            |
| CSV Upload        | Implemented            |
| Email Tables      | Implemented            |
| Status Indicators | Implemented            |
| Slack Connection  | Implemented            |
| Loading States    | Implemented            |
| Empty States      | Implemented            |
| Error States      | Implemented            |
| Responsive UI     | Next.js + Tailwind CSS |

---

# 📌 Future Improvements

Possible future improvements include:

* Retry configuration with exponential backoff
* Dead-letter queue for permanently failed emails
* Email templates
* Campaign analytics
* Email open and click tracking
* User-configurable sender limits
* Campaign pause and resume
* Better Elasticsearch filtering
* Role-based access control
* Production email provider integration
* Advanced queue metrics
* WebSocket-based real-time dashboard updates

---

# 👨‍💻 Author

**Sahil Sonawane**

Full Stack Developer

---

# 📄 License

This project was created as part of a technical assignment.
