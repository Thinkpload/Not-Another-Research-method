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
