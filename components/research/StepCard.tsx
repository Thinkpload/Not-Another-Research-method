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
          <span className="w-6 h-6 rounded-full bg-emerald-600 flex items-center justify-center text-xs font-bold shrink-0">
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
