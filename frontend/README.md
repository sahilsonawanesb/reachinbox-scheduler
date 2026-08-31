# ReachInbox Scheduler — Frontend

Next.js (App Router) + TypeScript + Tailwind. Talks to the Express backend
purely over HTTP with `credentials: "include"`, using the httpOnly JWT cookie
the backend sets after Google OAuth.

## Setup

```bash
cd frontend
cp .env.example .env.local     # point NEXT_PUBLIC_API_BASE at your backend
npm install
npm run dev                    # http://localhost:3000
```

Make sure the backend's `FRONTEND_URL` env var matches wherever this runs
(`http://localhost:3000` by default), since it's used for CORS and the
post-login/Slack-connect redirect targets.

## Structure

```
src/
  app/
    page.tsx                 # login screen (Sign in with Google -> backend /auth/google)
    dashboard/
      layout.tsx              # auth guard (redirects to "/" if not logged in) + Header + Tabs
      scheduled/page.tsx
      sent/page.tsx
  components/
    Header.tsx                # user avatar/name/email + logout + Connect Slack
    DashboardTabs.tsx          # Scheduled/Sent tabs + Compose button
    ComposeModal.tsx           # subject/body/CSV upload/timing/rate config -> POST /campaigns
    EmailTable.tsx             # shared table for both Scheduled and Sent views
    ui/                        # Button, Input/Textarea, Modal, StatusBadge, States (empty/loading/error)
  lib/
    api.ts                     # fetch wrapper (credentials: include, error handling)
    types.ts                   # mirrors backend API response shapes
    useAuth.ts                 # fetches /auth/me, redirects unauthenticated users
    useEmailJobs.ts             # fetch + loading/error state for scheduled/sent lists
    refreshContext.tsx         # tiny context so scheduling a campaign refreshes the tables
```

## Notes / trade-offs
- Auth state lives entirely server-side (JWT httpOnly cookie); the frontend
  never touches the token directly, it just calls `/auth/me` on every
  dashboard load to check the session.
- The compose flow re-parses the uploaded file at submit time (in addition to
  the initial "how many leads did we detect" preview) so the recipient list
  sent to `/campaigns` always matches what's currently in the file input.
- Styling intentionally kept close to a neutral SaaS dashboard look
  (Tailwind + a single `brand` color) — swap the `brand` palette in
  `tailwind.config.ts` and adjust spacing/type in the components above to
  match your Figma exactly.
