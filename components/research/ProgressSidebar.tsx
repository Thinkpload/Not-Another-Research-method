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
    <aside className="w-56 shrink-0 hidden lg:flex flex-col gap-2 sticky top-8 self-start">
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
