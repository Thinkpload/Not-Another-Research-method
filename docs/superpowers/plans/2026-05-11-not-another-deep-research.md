# Not Another Deep Research — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Next.js 14 web app that runs structured 5-step BMAD market research using Perplexity API with real-time streaming, per-user auth via Supabase, and PDF/Markdown export.

**Architecture:** Next.js 14 App Router with server-only API Routes proxying Perplexity streaming responses to the browser. Supabase handles auth (email + Google) and PostgreSQL storage with RLS. The client reads the stream via `ReadableStream` and renders it live with react-markdown.

**Tech Stack:** Next.js 14, TypeScript, Tailwind CSS, shadcn/ui, Supabase (auth + PostgreSQL), Perplexity API (`sonar-pro`), react-markdown, remark-gfm, jsPDF, html2canvas

---

## File Map

```
/app
  layout.tsx                        — Root layout, Supabase session provider
  page.tsx                          — Landing page with auth CTA
  /auth
    page.tsx                        — Auth page (Supabase UI)
    callback/route.ts               — OAuth callback handler
  /new
    page.tsx                        — New research form
  /research/[id]
    page.tsx                        — Research page (server component, loads session)
    ResearchClient.tsx              — Client component: step runner + UI
  /history
    page.tsx                        — History list page
  /api
    /research
      /start/route.ts               — POST: create session
      /[id]/step/[n]/route.ts       — GET: stream step from Perplexity
      /[id]/step/[n]/refine/route.ts — POST: stream refined step
      /[id]/step/[n]/save/route.ts  — POST: save step to DB
      /[id]/route.ts                — GET: load full session
    /history/route.ts               — GET: list sessions for user

/components
  /research
    ProgressSidebar.tsx             — Left sidebar with step status
    StepCard.tsx                    — Collapsed/completed step card
    StepStream.tsx                  — Live streaming step content
    ActionBar.tsx                   — Продолжить / Углубиться / Переформулировать
    SourcesList.tsx                 — Clickable source links panel
    ExportButtons.tsx               — PDF + Markdown download buttons
  /ui                               — shadcn/ui components (auto-generated)

/lib
  /supabase
    client.ts                       — Browser Supabase client
    server.ts                       — Server Supabase client (cookies)
    middleware.ts                   — Session refresh middleware
  /perplexity
    client.ts                       — Perplexity fetch wrapper + stream helper
    prompts.ts                      — Step prompt templates
  /export
    pdf.ts                          — jsPDF + html2canvas export
    markdown.ts                     — Markdown concatenation + download

/types
  research.ts                       — TypeScript interfaces

/middleware.ts                       — Supabase auth middleware (route protection)
```

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `.env.local.example`

- [ ] **Step 1: Bootstrap Next.js project**

Run in the workspace root (`c:\Users\gllex\_DEV_PROJECTS_2026\Research method`):
```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --yes
```
Expected: Next.js project files created in the workspace folder.

- [ ] **Step 2: Install dependencies**

```bash
npm install @supabase/supabase-js @supabase/ssr react-markdown remark-gfm jspdf html2canvas
npm install -D @types/node
npx shadcn@latest init --defaults
npx shadcn@latest add button card input textarea badge scroll-area separator progress
```

- [ ] **Step 3: Create `.env.local.example`**

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
PERPLEXITY_API_KEY=pplx-your-key
```

- [ ] **Step 4: Copy to `.env.local` and fill in real values**

```bash
cp .env.local.example .env.local
```
Then edit `.env.local` with real Supabase project URL, anon key, and Perplexity API key.

- [ ] **Step 5: Verify dev server starts**

```bash
npm run dev
```
Expected: Server starts at http://localhost:3000 with default Next.js page.

- [ ] **Step 6: Commit**

```bash
git init
git add .
git commit -m "feat: scaffold Next.js 14 project with Supabase + shadcn"
```

---

## Task 2: TypeScript Types

**Files:**
- Create: `types/research.ts`

- [ ] **Step 1: Create types file**

```typescript
// types/research.ts

export type ResearchStatus = 'in_progress' | 'completed'

export interface ResearchSession {
  id: string
  user_id: string
  topic: string
  goal: string
  region: string | null
  status: ResearchStatus
  created_at: string
  updated_at: string
  steps?: ResearchStep[]
}

export interface ResearchStep {
  id: string
  session_id: string
  step_number: number // 1-5, 6 = final
  content: string | null
  sources: Source[] | null
  completed_at: string | null
}

export interface Source {
  title: string
  url: string
}

export type StepStatus = 'pending' | 'streaming' | 'completed' | 'refining'

export interface StepState {
  stepNumber: number
  status: StepStatus
  content: string
  sources: Source[]
}

export interface RefineRequest {
  instruction: string
  type: 'deepen' | 'rephrase'
}
```

- [ ] **Step 2: Commit**

```bash
git add types/research.ts
git commit -m "feat: add TypeScript types for research domain"
```

---

## Task 3: Supabase Setup

**Files:**
- Create: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `middleware.ts`

- [ ] **Step 1: Create browser Supabase client**

```typescript
// lib/supabase/client.ts
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

- [ ] **Step 2: Create server Supabase client**

```typescript
// lib/supabase/server.ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Called from Server Component — can be ignored
          }
        },
      },
    }
  )
}
```

- [ ] **Step 3: Create auth middleware**

```typescript
// middleware.ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const protectedPaths = ['/new', '/research', '/history']
  const isProtected = protectedPaths.some(p =>
    request.nextUrl.pathname.startsWith(p)
  )

  if (isProtected && !user) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/auth).*)'],
}
```

- [ ] **Step 4: Create Supabase DB tables (run in Supabase SQL editor)**

```sql
-- Enable UUID extension
create extension if not exists "pgcrypto";

-- research_sessions
create table public.research_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  topic         text not null,
  goal          text not null,
  region        text,
  status        text not null default 'in_progress',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.research_sessions enable row level security;

create policy "Users can manage own sessions"
  on public.research_sessions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- research_steps
create table public.research_steps (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references public.research_sessions(id) on delete cascade,
  step_number   int not null,
  content       text,
  sources       jsonb,
  completed_at  timestamptz
);

alter table public.research_steps enable row level security;

create policy "Users can manage own steps"
  on public.research_steps
  for all
  using (
    exists (
      select 1 from public.research_sessions
      where id = research_steps.session_id
      and user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.research_sessions
      where id = research_steps.session_id
      and user_id = auth.uid()
    )
  );
```

- [ ] **Step 5: Enable Google OAuth in Supabase dashboard**

Go to Supabase Dashboard → Authentication → Providers → Google → enable and add credentials.

- [ ] **Step 6: Commit**

```bash
git add lib/supabase/ middleware.ts
git commit -m "feat: add Supabase clients and auth middleware"
```

---

## Task 4: Perplexity Client + Prompt Templates

**Files:**
- Create: `lib/perplexity/client.ts`, `lib/perplexity/prompts.ts`

- [ ] **Step 1: Create Perplexity streaming client**

```typescript
// lib/perplexity/client.ts

const PERPLEXITY_API_URL = 'https://api.perplexity.ai/chat/completions'

export interface PerplexityMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export async function streamPerplexity(
  messages: PerplexityMessage[]
): Promise<ReadableStream<Uint8Array>> {
  const response = await fetch(PERPLEXITY_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'sonar-pro',
      messages,
      stream: true,
      max_tokens: 4000,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Perplexity API error ${response.status}: ${error}`)
  }

  return response.body!
}

// Parse SSE chunks from Perplexity stream into text deltas
export function parseSSEStream(
  stream: ReadableStream<Uint8Array>
): ReadableStream<string> {
  const decoder = new TextDecoder()
  const reader = stream.getReader()

  return new ReadableStream<string>({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          controller.close()
          return
        }

        const text = decoder.decode(value, { stream: true })
        const lines = text.split('\n')

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') {
            controller.close()
            return
          }
          try {
            const json = JSON.parse(data)
            const delta = json.choices?.[0]?.delta?.content
            if (delta) controller.enqueue(delta)
          } catch {
            // Ignore malformed chunks
          }
        }
      }
    },
    cancel() {
      reader.cancel()
    },
  })
}
```

- [ ] **Step 2: Create prompt templates**

```typescript
// lib/perplexity/prompts.ts
import type { PerplexityMessage } from './client'

const SYSTEM_PROMPT = `You are a professional market research analyst. Your task is to conduct comprehensive research using ONLY current information from the internet — never rely on training data for facts.

CRITICAL RULES:
- Every factual claim MUST be accompanied by a source URL
- Format sources at the end of each section as: [Source Title](URL)
- Output structured Markdown with the exact headers specified
- Be specific, data-driven, and analytical
- Today's date is ${new Date().toISOString().split('T')[0]}`

interface ResearchContext {
  topic: string
  goal: string
  region?: string | null
}

function regionClause(region?: string | null) {
  return region ? ` Focus on the region/segment: ${region}.` : ''
}

export function buildStepMessages(
  step: number,
  ctx: ResearchContext,
  refinement?: string
): PerplexityMessage[] {
  const stepPrompts: Record<number, string> = {
    1: `Conduct initial scope analysis for the research topic.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} market overview 2024 2025"
- "${ctx.topic} industry size growth"
- "${ctx.topic} market definition segments"

Document:
## Scope & Market Overview
- What is this market / topic?
- Key sub-segments and boundaries
- Market size estimate (with source)
- Growth trajectory

## Research Scope Confirmed
- Aspects to be covered in this research
- Primary focus: competitors / customers / both

All sections must include source URLs.`,

    2: `Conduct customer behavior and segmentation analysis.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} customer behavior patterns 2024 2025"
- "${ctx.topic} target audience demographics"
- "${ctx.topic} psychographic profiles"
- "${ctx.topic} customer motivation drivers"

Document:

## Behavioral Patterns
- How does the audience behave when choosing/using the product?
- What influences their behavior?

## Demographic Segments
- Age, income, geography, education
- Most significant segments

## Psychographics
- Audience values and priorities
- Lifestyle and motivation

All sections must include source URLs.`,

    3: `Conduct pain points and unmet needs analysis.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} customer pain points 2024"
- "${ctx.topic} customer frustrations complaints reviews"
- "${ctx.topic} unmet needs market gaps"
- "${ctx.topic} barriers to adoption"

Document:

## Key Problems & Pain Points
- What frustrates / dissatisfies customers today?
- Frequency and severity of each pain point

## Unmet Needs
- What does the market not yet offer customers?
- Where do obvious gaps exist?

## Adoption Barriers
- What prevents customers from buying / switching?

All sections must include source URLs.`,

    4: `Conduct decision-making process and customer journey analysis.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} customer decision making process"
- "${ctx.topic} buying criteria factors"
- "${ctx.topic} customer journey stages"
- "${ctx.topic} purchase decision influencers"

Document:

## Decision-Making Process
- Stages: Awareness → Consideration → Decision → Purchase → Loyalty
- Typical time per stage

## Selection Criteria
- Key factors customers use to choose (price, reliability, reputation, etc.)
- How these factors are weighted

## Touchpoints
- Where do customers discover products? (social media, referrals, search)
- What influences the final decision?

All sections must include source URLs.`,

    5: `Conduct competitive landscape analysis.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Search for:
- "${ctx.topic} key players market share 2024 2025"
- "${ctx.topic} competitive landscape analysis"
- "${ctx.topic} competitor strengths weaknesses"
- "${ctx.topic} market positioning differentiation"

Document:

## Key Players
- Top 3-5 competitors with estimated market share

## Positioning
- How does each competitor position itself?
- What differentiates their offerings?

## Competitive SWOT
- Strengths and weaknesses of main players
- Threats and opportunities for a new/existing player

## Market Niches & Opportunities
- Where is competition weaker?
- What unoccupied positions exist?

All sections must include source URLs.`,

    6: `Synthesize all research into strategic conclusions.

Topic: ${ctx.topic}
Goal: ${ctx.goal}${regionClause(ctx.region)}

Based on all 5 research steps already completed, produce:

## Final Research Report: ${ctx.topic}

### 1. Key Customer Insights
(2-3 most important findings about the audience)

### 2. Critical Pain Points to Address
(Top pain points that represent the biggest opportunity)

### 3. Competitive Opportunity
(Where there is room for growth or differentiation)

### 4. Recommended Positioning
(How to differentiate from competitors)

### 5. Next Steps
(3 concrete, actionable next steps)

---
*Research conducted using BMAD Research Method 2026 | Not Another Deep Research*`,
  }

  const userContent = refinement
    ? `${stepPrompts[step]}\n\n---\nADDITIONAL FOCUS: ${refinement}`
    : stepPrompts[step]

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userContent },
  ]
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/perplexity/
git commit -m "feat: add Perplexity streaming client and prompt templates"
```

---

## Task 5: API Routes

**Files:**
- Create: `app/api/research/start/route.ts`
- Create: `app/api/research/[id]/step/[n]/route.ts`
- Create: `app/api/research/[id]/step/[n]/refine/route.ts`
- Create: `app/api/research/[id]/step/[n]/save/route.ts`
- Create: `app/api/research/[id]/route.ts`
- Create: `app/api/history/route.ts`

- [ ] **Step 1: Create session start route**

```typescript
// app/api/research/start/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const { topic, goal, region } = body

  if (!topic || !goal) {
    return NextResponse.json({ error: 'topic and goal are required' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('research_sessions')
    .insert({ user_id: user.id, topic, goal, region: region || null })
    .select('id')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ sessionId: data.id })
}
```

- [ ] **Step 2: Create step streaming route**

```typescript
// app/api/research/[id]/step/[n]/route.ts
import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { streamPerplexity, parseSSEStream } from '@/lib/perplexity/client'
import { buildStepMessages } from '@/lib/perplexity/prompts'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; n: string }> }
) {
  const { id, n } = await params
  const stepNumber = parseInt(n, 10)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { data: session } = await supabase
    .from('research_sessions')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!session) return new Response('Not found', { status: 404 })

  const messages = buildStepMessages(stepNumber, {
    topic: session.topic,
    goal: session.goal,
    region: session.region,
  })

  const rawStream = await streamPerplexity(messages)
  const textStream = parseSSEStream(rawStream)
  const encoder = new TextEncoder()

  const outputStream = new ReadableStream({
    async pull(controller) {
      const reader = textStream.getReader()
      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          controller.close()
          return
        }
        controller.enqueue(encoder.encode(value))
      }
    },
  })

  return new Response(outputStream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'Cache-Control': 'no-cache',
    },
  })
}
```

- [ ] **Step 3: Create step refinement route**

```typescript
// app/api/research/[id]/step/[n]/refine/route.ts
import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { streamPerplexity, parseSSEStream } from '@/lib/perplexity/client'
import { buildStepMessages } from '@/lib/perplexity/prompts'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; n: string }> }
) {
  const { id, n } = await params
  const stepNumber = parseInt(n, 10)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { data: session } = await supabase
    .from('research_sessions')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!session) return new Response('Not found', { status: 404 })

  const { instruction } = await request.json()
  if (!instruction) return new Response('instruction required', { status: 400 })

  const messages = buildStepMessages(
    stepNumber,
    { topic: session.topic, goal: session.goal, region: session.region },
    instruction
  )

  const rawStream = await streamPerplexity(messages)
  const textStream = parseSSEStream(rawStream)
  const encoder = new TextEncoder()

  const outputStream = new ReadableStream({
    async pull(controller) {
      const reader = textStream.getReader()
      while (true) {
        const { done, value } = await reader.read()
        if (done) { controller.close(); return }
        controller.enqueue(encoder.encode(value))
      }
    },
  })

  return new Response(outputStream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'Cache-Control': 'no-cache',
    },
  })
}
```

- [ ] **Step 4: Create step save route**

```typescript
// app/api/research/[id]/step/[n]/save/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; n: string }> }
) {
  const { id, n } = await params
  const stepNumber = parseInt(n, 10)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Verify session ownership
  const { data: session } = await supabase
    .from('research_sessions')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { content, sources } = await request.json()

  // Upsert step
  const { error } = await supabase
    .from('research_steps')
    .upsert({
      session_id: id,
      step_number: stepNumber,
      content,
      sources,
      completed_at: new Date().toISOString(),
    }, { onConflict: 'session_id,step_number' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Mark session completed when final step (6) saved
  if (stepNumber === 6) {
    await supabase
      .from('research_sessions')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', id)
  }

  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 5: Create session load route**

```typescript
// app/api/research/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: session, error } = await supabase
    .from('research_sessions')
    .select('*, steps:research_steps(*)')
    .eq('id', id)
    .eq('user_id', user.id)
    .order('step_number', { referencedTable: 'research_steps' })
    .single()

  if (error || !session) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json(session)
}
```

- [ ] **Step 6: Create history route**

```typescript
// app/api/history/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('research_sessions')
    .select('id, topic, goal, region, status, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json(data)
}
```

- [ ] **Step 7: Add unique constraint for step upsert (run in Supabase SQL editor)**

```sql
alter table public.research_steps
  add constraint research_steps_session_step_unique
  unique (session_id, step_number);
```

- [ ] **Step 8: Commit**

```bash
git add app/api/
git commit -m "feat: add all API routes for research sessions and steps"
```

---

## Task 6: Auth Pages

**Files:**
- Modify: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `app/auth/page.tsx`
- Create: `app/auth/callback/route.ts`

- [ ] **Step 1: Update root layout**

```typescript
// app/layout.tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Not Another Deep Research',
  description: 'Structured BMAD market research powered by Perplexity',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-zinc-950 text-zinc-100 min-h-screen`}>
        {children}
      </body>
    </html>
  )
}
```

- [ ] **Step 2: Create landing page**

```typescript
// app/page.tsx
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Button } from '@/components/ui/button'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) redirect('/new')

  return (
    <main className="flex flex-col items-center justify-center min-h-screen gap-8 px-4">
      <div className="text-center max-w-2xl">
        <h1 className="text-5xl font-bold tracking-tight mb-4">
          Not Another Deep Research
        </h1>
        <p className="text-zinc-400 text-xl mb-8">
          Structured 5-step market research powered by real-time web intelligence.
          No hallucinations. Only cited sources.
        </p>
        <div className="flex gap-4 justify-center">
          <Button asChild size="lg">
            <Link href="/auth">Get Started</Link>
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-6 max-w-3xl text-sm text-zinc-400 mt-8">
        {[
          ['🔍', 'Real-time search', 'Perplexity searches the web for you'],
          ['📋', '5-step BMAD method', 'Audience → Pain points → Journey → Competition → Strategy'],
          ['📄', 'Export ready', 'Download as PDF or Markdown'],
        ].map(([icon, title, desc]) => (
          <div key={title} className="bg-zinc-900 rounded-xl p-4 text-center">
            <div className="text-2xl mb-2">{icon}</div>
            <div className="font-medium text-zinc-200 mb-1">{title}</div>
            <div>{desc}</div>
          </div>
        ))}
      </div>
    </main>
  )
}
```

- [ ] **Step 3: Create auth page**

```typescript
// app/auth/page.tsx
'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function AuthPage() {
  const supabase = createClient()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) { setError(error.message); setLoading(false); return }
      router.push('/new')
    } else {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) { setError(error.message); setLoading(false); return }
      setMessage('Check your email to confirm your account.')
    }
    setLoading(false)
  }

  async function handleGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  return (
    <main className="flex items-center justify-center min-h-screen px-4">
      <div className="w-full max-w-sm bg-zinc-900 rounded-2xl p-8 space-y-6">
        <h1 className="text-2xl font-bold text-center">Not Another Deep Research</h1>

        <Button variant="outline" className="w-full" onClick={handleGoogle}>
          Continue with Google
        </Button>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-zinc-700" />
          <span className="text-zinc-500 text-sm">or</span>
          <div className="flex-1 h-px bg-zinc-700" />
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-4">
          <Input
            type="email"
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            className="bg-zinc-800 border-zinc-700"
          />
          <Input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            className="bg-zinc-800 border-zinc-700"
          />
          {error && <p className="text-red-400 text-sm">{error}</p>}
          {message && <p className="text-green-400 text-sm">{message}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Loading...' : mode === 'signin' ? 'Sign In' : 'Sign Up'}
          </Button>
        </form>

        <p className="text-center text-sm text-zinc-400">
          {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
          <button
            className="text-zinc-200 underline"
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          >
            {mode === 'signin' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>
    </main>
  )
}
```

- [ ] **Step 4: Create OAuth callback route**

```typescript
// app/auth/callback/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const supabase = await createClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  return NextResponse.redirect(`${origin}/new`)
}
```

- [ ] **Step 5: Verify auth flow works**

```bash
npm run dev
```
Navigate to http://localhost:3000 → click "Get Started" → sign up with email → check Supabase dashboard for new user.

- [ ] **Step 6: Commit**

```bash
git add app/layout.tsx app/page.tsx app/auth/
git commit -m "feat: add landing page and auth flow"
```

---

## Task 7: Export Utilities

**Files:**
- Create: `lib/export/pdf.ts`
- Create: `lib/export/markdown.ts`

- [ ] **Step 1: Create PDF export**

```typescript
// lib/export/pdf.ts
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

export async function exportToPDF(elementId: string, filename: string) {
  const element = document.getElementById(elementId)
  if (!element) throw new Error(`Element #${elementId} not found`)

  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#09090b', // zinc-950
    useCORS: true,
  })

  const imgData = canvas.toDataURL('image/png')
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pdfWidth = pdf.internal.pageSize.getWidth()
  const pdfHeight = (canvas.height * pdfWidth) / canvas.width

  let heightLeft = pdfHeight
  let position = 0

  pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight)
  heightLeft -= pdf.internal.pageSize.getHeight()

  while (heightLeft > 0) {
    position = heightLeft - pdfHeight
    pdf.addPage()
    pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight)
    heightLeft -= pdf.internal.pageSize.getHeight()
  }

  pdf.save(filename)
}
```

- [ ] **Step 2: Create Markdown export**

```typescript
// lib/export/markdown.ts
import type { ResearchStep, ResearchSession } from '@/types/research'

const STEP_TITLES: Record<number, string> = {
  1: 'Step 1 — Market Overview & Scope',
  2: 'Step 2 — Customer Behavior & Segmentation',
  3: 'Step 3 — Pain Points & Unmet Needs',
  4: 'Step 4 — Decision Process & Customer Journey',
  5: 'Step 5 — Competitive Landscape',
  6: 'Final — Strategic Conclusions',
}

export function buildMarkdown(session: ResearchSession, steps: ResearchStep[]): string {
  const lines: string[] = [
    `# Research Report: ${session.topic}`,
    '',
    `**Goal:** ${session.goal}`,
    session.region ? `**Region/Segment:** ${session.region}` : '',
    `**Date:** ${new Date(session.created_at).toLocaleDateString()}`,
    `**Method:** BMAD Research Method 2026 | Not Another Deep Research`,
    '',
    '---',
    '',
  ]

  for (const step of steps) {
    if (!step.content) continue
    lines.push(`## ${STEP_TITLES[step.step_number] ?? `Step ${step.step_number}`}`)
    lines.push('')
    lines.push(step.content)
    lines.push('')
    lines.push('---')
    lines.push('')
  }

  return lines.join('\n')
}

export function downloadMarkdown(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/export/
git commit -m "feat: add PDF and Markdown export utilities"
```

---

## Task 8: Research UI Components

**Files:**
- Create: `components/research/ProgressSidebar.tsx`
- Create: `components/research/SourcesList.tsx`
- Create: `components/research/ActionBar.tsx`
- Create: `components/research/StepCard.tsx`
- Create: `components/research/ExportButtons.tsx`

- [ ] **Step 1: Create ProgressSidebar**

```typescript
// components/research/ProgressSidebar.tsx
'use client'

import Link from 'next/link'
import type { StepState } from '@/types/research'

const STEP_LABELS: Record<number, string> = {
  1: 'Market Overview',
  2: 'Customer Behavior',
  3: 'Pain Points',
  4: 'Customer Journey',
  5: 'Competition',
  6: 'Final Report',
}

interface Props {
  steps: StepState[]
  currentStep: number
}

export function ProgressSidebar({ steps, currentStep }: Props) {
  return (
    <aside className="w-56 shrink-0 hidden lg:flex flex-col gap-2 sticky top-8">
      <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
        Research Steps
      </div>
      {[1, 2, 3, 4, 5, 6].map(n => {
        const step = steps.find(s => s.stepNumber === n)
        const status = step?.status ?? 'pending'
        const isActive = n === currentStep

        return (
          <div
            key={n}
            className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg transition-colors ${
              isActive
                ? 'bg-zinc-800 text-zinc-100'
                : status === 'completed'
                ? 'text-zinc-400'
                : 'text-zinc-600'
            }`}
          >
            <span className="w-5 h-5 shrink-0 flex items-center justify-center text-xs">
              {status === 'completed' ? '✓' : status === 'streaming' || status === 'refining' ? '⟳' : n}
            </span>
            <span className="truncate">{STEP_LABELS[n]}</span>
          </div>
        )
      })}
      <div className="mt-4 pt-4 border-t border-zinc-800">
        <Link href="/history" className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors">
          ← History
        </Link>
      </div>
    </aside>
  )
}
```

- [ ] **Step 2: Create SourcesList**

```typescript
// components/research/SourcesList.tsx
import type { Source } from '@/types/research'

interface Props {
  sources: Source[]
}

export function SourcesList({ sources }: Props) {
  if (!sources.length) return null

  return (
    <div className="mt-4 p-4 bg-zinc-900 rounded-xl border border-zinc-800">
      <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
        Sources
      </div>
      <ul className="space-y-1.5">
        {sources.map((source, i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            <span className="text-zinc-600 shrink-0 mt-0.5">{i + 1}.</span>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 underline break-all transition-colors"
            >
              {source.title || source.url}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 3: Create ActionBar**

```typescript
// components/research/ActionBar.tsx
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

interface Props {
  onContinue: () => void
  onRefine: (instruction: string, type: 'deepen' | 'rephrase') => void
  disabled?: boolean
}

export function ActionBar({ onContinue, onRefine, disabled }: Props) {
  const [mode, setMode] = useState<'idle' | 'deepen' | 'rephrase'>('idle')
  const [instruction, setInstruction] = useState('')

  function handleSubmitRefine(type: 'deepen' | 'rephrase') {
    if (!instruction.trim()) return
    onRefine(instruction.trim(), type)
    setInstruction('')
    setMode('idle')
  }

  return (
    <div className="mt-6 space-y-3">
      {mode === 'idle' ? (
        <div className="flex flex-wrap gap-3">
          <Button onClick={onContinue} disabled={disabled} className="bg-emerald-600 hover:bg-emerald-500">
            ✅ Continue to Next Step
          </Button>
          <Button
            variant="outline"
            onClick={() => setMode('deepen')}
            disabled={disabled}
            className="border-zinc-700 text-zinc-300"
          >
            🔍 Go Deeper
          </Button>
          <Button
            variant="outline"
            onClick={() => setMode('rephrase')}
            disabled={disabled}
            className="border-zinc-700 text-zinc-300"
          >
            ✏️ Rephrase
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <Textarea
            value={instruction}
            onChange={e => setInstruction(e.target.value)}
            placeholder={
              mode === 'deepen'
                ? 'What specific aspect should we dive deeper into?'
                : 'How should we rephrase or refocus this step?'
            }
            className="bg-zinc-800 border-zinc-700 min-h-24 resize-none"
            autoFocus
          />
          <div className="flex gap-3">
            <Button
              onClick={() => handleSubmitRefine(mode)}
              disabled={!instruction.trim() || disabled}
              className="bg-blue-600 hover:bg-blue-500"
            >
              {mode === 'deepen' ? '🔍 Research Deeper' : '✏️ Rephrase & Re-run'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => { setMode('idle'); setInstruction('') }}
              className="text-zinc-400"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Create StepCard (collapsed completed step)**

```typescript
// components/research/StepCard.tsx
'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { StepState } from '@/types/research'
import { SourcesList } from './SourcesList'

const STEP_LABELS: Record<number, string> = {
  1: 'Market Overview',
  2: 'Customer Behavior',
  3: 'Pain Points',
  4: 'Customer Journey',
  5: 'Competition',
  6: 'Final Report',
}

interface Props {
  step: StepState
}

export function StepCard({ step }: Props) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="border border-zinc-800 rounded-2xl overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center justify-between px-6 py-4 bg-zinc-900 hover:bg-zinc-800 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <span className="w-6 h-6 rounded-full bg-emerald-600 flex items-center justify-center text-xs font-bold">
            ✓
          </span>
          <span className="font-medium text-zinc-200">
            Step {step.stepNumber} — {STEP_LABELS[step.stepNumber]}
          </span>
        </div>
        <span className="text-zinc-500 text-sm">{expanded ? '▲' : '▼'}</span>
      </button>
      {expanded && (
        <div className="px-6 py-5 bg-zinc-950">
          <div className="prose prose-invert prose-zinc max-w-none prose-a:text-blue-400">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{step.content}</ReactMarkdown>
          </div>
          <SourcesList sources={step.sources} />
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 5: Create ExportButtons**

```typescript
// components/research/ExportButtons.tsx
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { exportToPDF } from '@/lib/export/pdf'
import { buildMarkdown, downloadMarkdown } from '@/lib/export/markdown'
import type { ResearchSession, ResearchStep } from '@/types/research'

interface Props {
  session: ResearchSession
  steps: ResearchStep[]
  elementId: string
}

export function ExportButtons({ session, steps, elementId }: Props) {
  const [pdfLoading, setPdfLoading] = useState(false)

  async function handlePDF() {
    setPdfLoading(true)
    try {
      const filename = `research-${session.topic.slice(0, 30).replace(/\s+/g, '-')}.pdf`
      await exportToPDF(elementId, filename)
    } finally {
      setPdfLoading(false)
    }
  }

  function handleMarkdown() {
    const content = buildMarkdown(session, steps)
    const filename = `research-${session.topic.slice(0, 30).replace(/\s+/g, '-')}.md`
    downloadMarkdown(content, filename)
  }

  return (
    <div className="flex gap-3 flex-wrap">
      <Button
        variant="outline"
        onClick={handlePDF}
        disabled={pdfLoading}
        className="border-zinc-700 text-zinc-300"
      >
        {pdfLoading ? 'Generating PDF...' : '⬇ Download PDF'}
      </Button>
      <Button
        variant="outline"
        onClick={handleMarkdown}
        className="border-zinc-700 text-zinc-300"
      >
        ⬇ Download Markdown
      </Button>
    </div>
  )
}
```

- [ ] **Step 6: Commit**

```bash
git add components/research/
git commit -m "feat: add all research UI components"
```

---

## Task 9: Research Page — Main Client

**Files:**
- Create: `app/research/[id]/ResearchClient.tsx`
- Create: `app/research/[id]/page.tsx`

- [ ] **Step 1: Create ResearchClient (the main orchestrator)**

```typescript
// app/research/[id]/ResearchClient.tsx
'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { ResearchSession, StepState, Source } from '@/types/research'
import { ProgressSidebar } from '@/components/research/ProgressSidebar'
import { StepCard } from '@/components/research/StepCard'
import { ActionBar } from '@/components/research/ActionBar'
import { SourcesList } from '@/components/research/SourcesList'
import { ExportButtons } from '@/components/research/ExportButtons'

const TOTAL_STEPS = 6

// Naive source extraction: find markdown links [title](url)
function extractSources(content: string): Source[] {
  const regex = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g
  const sources: Source[] = []
  let match
  while ((match = regex.exec(content)) !== null) {
    if (!sources.find(s => s.url === match[2])) {
      sources.push({ title: match[1], url: match[2] })
    }
  }
  return sources
}

interface Props {
  session: ResearchSession
}

export function ResearchClient({ session }: Props) {
  const [steps, setSteps] = useState<StepState[]>(() => {
    // Pre-populate completed steps from DB
    return (session.steps ?? []).map(s => ({
      stepNumber: s.step_number,
      status: 'completed' as const,
      content: s.content ?? '',
      sources: s.sources ?? [],
    }))
  })

  const completedStepNumbers = steps.filter(s => s.status === 'completed').map(s => s.stepNumber)
  const nextStep = Math.min(...[1, 2, 3, 4, 5, 6].filter(n => !completedStepNumbers.includes(n)), 7)
  const [currentStep, setCurrentStep] = useState(nextStep <= 6 ? nextStep : 6)
  const [isRunning, setIsRunning] = useState(false)
  const [activeContent, setActiveContent] = useState('')
  const activeContentRef = useRef('')
  const bottomRef = useRef<HTMLDivElement>(null)

  // Auto-scroll during streaming
  useEffect(() => {
    if (isRunning) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [activeContent, isRunning])

  const runStep = useCallback(async (stepNumber: number, refinement?: { instruction: string }) => {
    setIsRunning(true)
    setActiveContent('')
    activeContentRef.current = ''
    setCurrentStep(stepNumber)

    // Mark step as streaming
    setSteps(prev => {
      const existing = prev.find(s => s.stepNumber === stepNumber)
      if (existing) {
        return prev.map(s =>
          s.stepNumber === stepNumber
            ? { ...s, status: refinement ? 'refining' : 'streaming', content: '', sources: [] }
            : s
        )
      }
      return [...prev, { stepNumber, status: refinement ? 'refining' : 'streaming', content: '', sources: [] }]
    })

    try {
      const url = refinement
        ? `/api/research/${session.id}/step/${stepNumber}/refine`
        : `/api/research/${session.id}/step/${stepNumber}`

      const response = refinement
        ? await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ instruction: refinement.instruction }),
          })
        : await fetch(url)

      if (!response.ok) throw new Error('Stream request failed')

      const reader = response.body!.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        activeContentRef.current += chunk
        setActiveContent(activeContentRef.current)
      }

      const finalContent = activeContentRef.current
      const sources = extractSources(finalContent)

      // Save to DB
      await fetch(`/api/research/${session.id}/step/${stepNumber}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: finalContent, sources }),
      })

      // Mark completed
      setSteps(prev =>
        prev.map(s =>
          s.stepNumber === stepNumber
            ? { ...s, status: 'completed', content: finalContent, sources }
            : s
        )
      )
      setActiveContent('')
    } catch (err) {
      console.error('Step failed:', err)
      setSteps(prev =>
        prev.map(s =>
          s.stepNumber === stepNumber
            ? { ...s, status: 'pending' }
            : s
        )
      )
    } finally {
      setIsRunning(false)
    }
  }, [session.id])

  // Auto-start first incomplete step
  useEffect(() => {
    if (nextStep <= 6 && !isRunning && steps.every(s => s.status !== 'streaming' && s.status !== 'refining')) {
      // Only auto-start if this is a fresh session (no steps yet)
      if (steps.length === 0) {
        runStep(1)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const completedSteps = steps.filter(s => s.status === 'completed')
  const activeStep = steps.find(s => s.status === 'streaming' || s.status === 'refining')
  const activeStepNumber = activeStep?.stepNumber ?? currentStep
  const isFullyComplete = completedStepNumbers.includes(6)

  function handleContinue() {
    const next = activeStepNumber + 1
    if (next <= TOTAL_STEPS) runStep(next)
  }

  function handleRefine(instruction: string) {
    runStep(activeStepNumber, { instruction })
  }

  return (
    <div className="flex gap-8 max-w-6xl mx-auto px-4 py-8">
      <ProgressSidebar steps={steps} currentStep={activeStepNumber} />

      <div id="research-content" className="flex-1 min-w-0 space-y-4">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-zinc-100">{session.topic}</h1>
          <p className="text-zinc-400 mt-1">{session.goal}</p>
          {session.region && (
            <span className="inline-block mt-2 text-xs bg-zinc-800 text-zinc-400 px-2 py-1 rounded">
              {session.region}
            </span>
          )}
        </div>

        {/* Completed steps (collapsed) */}
        {completedSteps
          .filter(s => s.stepNumber !== activeStepNumber)
          .map(step => (
            <StepCard key={step.stepNumber} step={step} />
          ))}

        {/* Active streaming step */}
        {(isRunning || (activeStep && activeStep.status === 'completed' && !isFullyComplete)) && (
          <div className="border border-zinc-700 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-zinc-900 flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold animate-pulse">
                {activeStepNumber}
              </span>
              <span className="font-medium text-zinc-200">
                {isRunning ? 'Researching...' : `Step ${activeStepNumber}`}
              </span>
            </div>
            <div className="px-6 py-5 bg-zinc-950">
              <div className="prose prose-invert prose-zinc max-w-none prose-a:text-blue-400">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {activeContent || ' '}
                </ReactMarkdown>
              </div>
            </div>
          </div>
        )}

        {/* Action bar — shown when streaming is done and not fully complete */}
        {!isRunning && !isFullyComplete && completedStepNumbers.includes(activeStepNumber) && (
          <div className="border border-zinc-800 rounded-2xl p-6 bg-zinc-900">
            <SourcesList sources={steps.find(s => s.stepNumber === activeStepNumber)?.sources ?? []} />
            <ActionBar
              onContinue={handleContinue}
              onRefine={handleRefine}
              disabled={isRunning}
            />
          </div>
        )}

        {/* Export — shown when complete */}
        {isFullyComplete && (
          <div className="border border-emerald-800 rounded-2xl p-6 bg-zinc-900 space-y-4">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold">
              ✅ Research Complete
            </div>
            <ExportButtons
              session={session}
              steps={(session.steps ?? []).map(s => ({
                ...s,
                content: steps.find(st => st.stepNumber === s.step_number)?.content ?? s.content ?? '',
                sources: steps.find(st => st.stepNumber === s.step_number)?.sources ?? s.sources ?? [],
              }))}
              elementId="research-content"
            />
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create research page (server component)**

```typescript
// app/research/[id]/page.tsx
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ResearchClient } from './ResearchClient'
import type { ResearchSession } from '@/types/research'

interface Props {
  params: Promise<{ id: string }>
}

export default async function ResearchPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('research_sessions')
    .select('*, steps:research_steps(*)')
    .eq('id', id)
    .order('step_number', { referencedTable: 'research_steps' })
    .single()

  if (!session) notFound()

  return <ResearchClient session={session as ResearchSession} />
}
```

- [ ] **Step 3: Install Tailwind Typography plugin**

```bash
npm install @tailwindcss/typography
```

Add to `tailwind.config.ts`:
```typescript
plugins: [require('@tailwindcss/typography')],
```

- [ ] **Step 4: Commit**

```bash
git add app/research/
git commit -m "feat: add research page with live streaming and step management"
```

---

## Task 10: New Research Form & History Page

**Files:**
- Create: `app/new/page.tsx`
- Create: `app/history/page.tsx`

- [ ] **Step 1: Create new research form**

```typescript
// app/new/page.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export default function NewResearchPage() {
  const router = useRouter()
  const [topic, setTopic] = useState('')
  const [goal, setGoal] = useState('')
  const [region, setRegion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const res = await fetch('/api/research/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, goal, region: region || undefined }),
    })

    if (!res.ok) {
      const { error } = await res.json()
      setError(error ?? 'Something went wrong')
      setLoading(false)
      return
    }

    const { sessionId } = await res.json()
    router.push(`/research/${sessionId}`)
  }

  return (
    <main className="flex items-center justify-center min-h-screen px-4">
      <div className="w-full max-w-xl bg-zinc-900 rounded-2xl p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">New Research</h1>
          <p className="text-zinc-400 text-sm mt-1">
            The app will run all 5 BMAD steps automatically using live web data.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300">
              Topic / Market / Problem *
            </label>
            <Input
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g. Electric vehicle charging infrastructure in Europe"
              required
              className="bg-zinc-800 border-zinc-700"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300">
              Research Goal *
            </label>
            <Textarea
              value={goal}
              onChange={e => setGoal(e.target.value)}
              placeholder="e.g. Identify market opportunities for a new B2B charging solution"
              required
              className="bg-zinc-800 border-zinc-700 min-h-24 resize-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300">
              Region / Segment <span className="text-zinc-500">(optional)</span>
            </label>
            <Input
              value={region}
              onChange={e => setRegion(e.target.value)}
              placeholder="e.g. Western Europe, SMB segment"
              className="bg-zinc-800 border-zinc-700"
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <Button type="submit" className="w-full" disabled={loading || !topic || !goal}>
            {loading ? 'Starting Research...' : '🔍 Start Research'}
          </Button>
        </form>
      </div>
    </main>
  )
}
```

- [ ] **Step 2: Create history page**

```typescript
// app/history/page.tsx
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export default async function HistoryPage() {
  const supabase = await createClient()
  const { data: sessions } = await supabase
    .from('research_sessions')
    .select('id, topic, goal, region, status, created_at')
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Research History</h1>
        <Button asChild>
          <Link href="/new">+ New Research</Link>
        </Button>
      </div>

      {!sessions?.length && (
        <div className="text-center text-zinc-400 py-16">
          <p className="text-lg mb-4">No research yet.</p>
          <Button asChild>
            <Link href="/new">Start your first research</Link>
          </Button>
        </div>
      )}

      <div className="space-y-4">
        {sessions?.map(session => (
          <Link
            key={session.id}
            href={`/research/${session.id}`}
            className="block bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 rounded-2xl p-5 transition-colors"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-semibold text-zinc-100 truncate">{session.topic}</h2>
                <p className="text-zinc-400 text-sm mt-1 line-clamp-1">{session.goal}</p>
                {session.region && (
                  <p className="text-zinc-500 text-xs mt-1">{session.region}</p>
                )}
              </div>
              <div className="shrink-0 flex flex-col items-end gap-2">
                <Badge
                  variant={session.status === 'completed' ? 'default' : 'secondary'}
                  className={session.status === 'completed' ? 'bg-emerald-700 text-white' : ''}
                >
                  {session.status === 'completed' ? '✓ Complete' : 'In Progress'}
                </Badge>
                <span className="text-xs text-zinc-500">
                  {new Date(session.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add app/new/ app/history/
git commit -m "feat: add new research form and history page"
```

---

## Task 11: Final Wiring & Verification

- [ ] **Step 1: Run the app and test full flow**

```bash
npm run dev
```

Test checklist:
1. Visit http://localhost:3000 — landing page shows
2. Click "Get Started" → auth page loads
3. Sign up with email
4. Redirect to `/new` — form shows
5. Fill in topic + goal → submit
6. Redirect to `/research/[id]` — Step 1 starts streaming automatically
7. Wait for Step 1 to complete → ActionBar appears
8. Click "Continue" → Step 2 streams
9. Click "Go Deeper" → type instruction → re-runs step
10. Complete all 6 steps → export buttons appear
11. Download PDF and Markdown → files download correctly
12. Visit `/history` → past session appears

- [ ] **Step 2: Run build to check for TypeScript errors**

```bash
npm run build
```
Expected: Build completes with no TypeScript errors.

- [ ] **Step 3: Fix any build errors found**

Common fixes:
- Missing `'use client'` directives
- Async params in Next.js 14 need `await params`
- Import path casing issues on Windows

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat: complete Not Another Deep Research app v1"
```

---

## Environment Variables Summary

```env
# .env.local
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
PERPLEXITY_API_KEY=pplx-...
```

The Perplexity key is **server-only** — never prefixed with `NEXT_PUBLIC_`.
