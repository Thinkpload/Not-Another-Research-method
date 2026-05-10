'use client'

import { useState } from 'react'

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
          <button
            onClick={onContinue}
            disabled={disabled}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            ✅ Continue to Next Step
          </button>
          <button
            onClick={() => setMode('deepen')}
            disabled={disabled}
            className="px-4 py-2 border border-zinc-700 text-zinc-300 hover:bg-zinc-800 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            🔍 Go Deeper
          </button>
          <button
            onClick={() => setMode('rephrase')}
            disabled={disabled}
            className="px-4 py-2 border border-zinc-700 text-zinc-300 hover:bg-zinc-800 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            ✏️ Rephrase
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            value={instruction}
            onChange={e => setInstruction(e.target.value)}
            placeholder={
              mode === 'deepen'
                ? 'What specific aspect should we dive deeper into?'
                : 'How should we rephrase or refocus this step?'
            }
            className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-500 min-h-24 resize-none"
            autoFocus
          />
          <div className="flex gap-3">
            <button
              onClick={() => handleSubmitRefine(mode)}
              disabled={!instruction.trim() || disabled}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
            >
              {mode === 'deepen' ? '🔍 Research Deeper' : '✏️ Rephrase & Re-run'}
            </button>
            <button
              onClick={() => { setMode('idle'); setInstruction('') }}
              className="px-4 py-2 text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
