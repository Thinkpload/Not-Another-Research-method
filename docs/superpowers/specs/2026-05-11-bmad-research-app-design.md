# Not Another Deep Research — Design Specification

**Date:** 2026-05-11  
**Status:** Approved

---

## Overview

A full-stack web application that conducts structured 5-step market research using the BMAD methodology. The user enters a research topic; the app sequentially queries Perplexity API (real-time internet search), streams results step by step, allows mid-step interaction, and produces an exportable report.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| LLM / Search | Perplexity API (`sonar-pro` model, streaming) |
| Auth | Supabase Auth (email + Google OAuth) |
| Database | Supabase PostgreSQL |
| Markdown render | react-markdown + remark-gfm |
| PDF export | jsPDF + html2canvas |
| Markdown export | File download (Blob) |

---

## Architecture

```
Browser (Next.js 14 App Router - Client Components)
  ↕ API Routes (Next.js Route Handlers)
      ↕ Perplexity API  — streaming via fetch + ReadableStream
      ↕ Supabase Client — auth session validation + DB read/write
          ├── research_sessions table
          └── research_steps table
```

- Perplexity API key lives **only** on the server (`.env.local`, never exposed to client).
- Client reads the stream via `fetch` with `ReadableStream` reader.
- Supabase Row Level Security (RLS) enforces per-user data isolation.

---

## Database Schema

### `research_sessions`
```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id       uuid NOT NULL REFERENCES auth.users(id)
topic         text NOT NULL
goal          text NOT NULL
region        text
status        text DEFAULT 'in_progress'  -- 'in_progress' | 'completed'
created_at    timestamptz DEFAULT now()
updated_at    timestamptz DEFAULT now()
```

### `research_steps`
```sql
id            uuid PRIMARY KEY DEFAULT gen_random_uuid()
session_id    uuid NOT NULL REFERENCES research_sessions(id) ON DELETE CASCADE
step_number   int NOT NULL   -- 1..5, 6 = final summary
content       text           -- full Markdown content of the step
sources       jsonb          -- [{ title, url }]
completed_at  timestamptz
```

RLS policies: users can only SELECT/INSERT/UPDATE rows where `user_id = auth.uid()`.

---

## UX Flow

### 1. Onboarding / Auth
- `/` — landing with "Sign in" / "Start research" CTA.
- `/auth` — Supabase Auth UI (email + Google).

### 2. New Research Form (`/new`)
Fields:
- **Topic/Market** (required)
- **Goal** (required)
- **Region / Segment** (optional)

On submit → creates `research_session` row → redirects to `/research/[sessionId]`.

### 3. Research Page (`/research/[sessionId]`)

Layout:
- **Left sidebar** — step progress tracker (Step 1..5 + Final), history link.
- **Main area** — active step content, streaming in real time.

Step lifecycle:
1. Step header appears with "Исследую..." spinner.
2. Perplexity streams Markdown content → rendered live via `react-markdown`.
3. Sources panel appears below content (clickable links).
4. **Action bar** appears after step completes:
   - `✅ Продолжить` — triggers next step automatically.
   - `🔍 Углубиться` — text input to specify what to dig deeper on; re-runs the step with additional context appended.
   - `✏️ Переформулировать` — text input to reframe the step query.
5. Completed step collapses to a summary card; active step is expanded.

### 4. Final Summary (Step 6)
Synthesizes all 5 steps into:
1. Key customer insights
2. Main pain points to address
3. Competitive opportunity
4. Recommended positioning
5. Next 3 concrete actions

### 5. Export
- **Download PDF** — renders the full research page via `html2canvas` → `jsPDF`.
- **Download Markdown** — concatenates all step content → `.md` file Blob download.

### 6. History (`/history`)
- List of past `research_sessions` for the authenticated user.
- Each card: topic, date, status badge, "Open" link.

---

## API Routes

| Route | Method | Description |
|---|---|---|
| `POST /api/research/start` | POST | Creates session in DB, returns `sessionId` |
| `GET /api/research/[sessionId]/step/[stepNum]` | GET (stream) | Streams Perplexity response for the given step |
| `POST /api/research/[sessionId]/step/[stepNum]/refine` | POST (stream) | Re-runs step with user refinement instruction |
| `POST /api/research/[sessionId]/step/[stepNum]/save` | POST | Saves completed step content + sources to DB |
| `GET /api/research/[sessionId]` | GET | Returns full session with all completed steps |
| `GET /api/history` | GET | Returns list of sessions for current user |

---

## Perplexity Prompt Strategy

Each step uses a **system prompt** establishing the analyst role, then a **user prompt** with:
- Resolved topic from session
- Step-specific search queries (4 parallel conceptual queries embedded in the prompt)
- Instruction to always cite sources with URLs
- Output format: structured Markdown with defined headers

The `sonar-pro` model handles real-time web search internally — no separate Search API needed.

---

## Security

- API key stored in `.env.local`, accessed only server-side.
- All API routes validate Supabase session via `createServerClient` before processing.
- RLS on all tables — enforced at DB level, not only application level.
- No user-supplied content is interpolated unsanitized into system prompts (topic/goal/region are passed as structured variables, not raw string concatenation into prompt role definitions).

---

## Project Structure

```
/app
  /auth              — Auth pages
  /new               — New research form
  /research/[id]     — Research page
  /history           — History page
  /api
    /research
      /start         — POST create session
      /[id]
        /step/[n]    — GET stream step
        /step/[n]/refine  — POST stream refinement
        /step/[n]/save    — POST save step
    /history         — GET history list
/components
  /research
    StepCard.tsx
    StepStream.tsx
    ActionBar.tsx
    SourcesList.tsx
    ProgressSidebar.tsx
    ExportButtons.tsx
  /ui                — shadcn/ui components
/lib
  /supabase          — client + server Supabase clients
  /perplexity        — API wrapper + prompt templates
  /export            — PDF + Markdown export utilities
/types               — TypeScript interfaces
```

---

## Out of Scope (v1)

- Team/workspace sharing
- Custom prompt templates in UI
- Real-time collaboration
- Mobile-native app
