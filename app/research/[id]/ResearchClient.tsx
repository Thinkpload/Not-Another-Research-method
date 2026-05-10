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

function extractSources(content: string): Source[] {
  const regex = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g
  const sources: Source[] = []
  let match: RegExpExecArray | null
  while ((match = regex.exec(content)) !== null) {
    const m = match
    if (!sources.find(s => s.url === m[2])) {
      sources.push({ title: m[1], url: m[2] })
    }
  }
  return sources
}

interface Props {
  session: ResearchSession
}

export function ResearchClient({ session }: Props) {
  const [steps, setSteps] = useState<StepState[]>(() =>
    (session.steps ?? []).map(s => ({
      stepNumber: s.step_number,
      status: 'completed' as const,
      content: s.content ?? '',
      sources: s.sources ?? [],
    }))
  )

  const completedStepNumbers = steps.filter(s => s.status === 'completed').map(s => s.stepNumber)
  const nextStep = [1, 2, 3, 4, 5, 6].find(n => !completedStepNumbers.includes(n)) ?? 7
  const [currentStep, setCurrentStep] = useState(nextStep <= TOTAL_STEPS ? nextStep : TOTAL_STEPS)
  const [isRunning, setIsRunning] = useState(false)
  const [activeContent, setActiveContent] = useState('')
  const activeContentRef = useRef('')
  const bottomRef = useRef<HTMLDivElement>(null)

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

      await fetch(`/api/research/${session.id}/step/${stepNumber}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: finalContent, sources }),
      })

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
          s.stepNumber === stepNumber ? { ...s, status: 'pending' } : s
        )
      )
    } finally {
      setIsRunning(false)
    }
  }, [session.id])

  // Auto-start first step on fresh sessions
  useEffect(() => {
    if (nextStep <= TOTAL_STEPS && steps.length === 0) {
      runStep(1)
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
          .filter(s => s.stepNumber !== activeStepNumber || isFullyComplete)
          .map(step => (
            <StepCard key={step.stepNumber} step={step} />
          ))}

        {/* Active streaming step */}
        {isRunning && (
          <div className="border border-zinc-700 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-zinc-900 flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold animate-pulse shrink-0">
                {activeStepNumber}
              </span>
              <span className="font-medium text-zinc-200">Researching...</span>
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

        {/* Action bar — shown when current step is done and not fully complete */}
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

        {/* Export — shown when fully complete */}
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
