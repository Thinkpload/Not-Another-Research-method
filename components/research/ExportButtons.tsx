'use client'

import { useState } from 'react'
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
      <button
        onClick={handlePDF}
        disabled={pdfLoading}
        className="px-4 py-2 border border-zinc-700 text-zinc-300 hover:bg-zinc-800 rounded-lg font-medium transition-colors disabled:opacity-50"
      >
        {pdfLoading ? 'Generating PDF...' : '⬇ Download PDF'}
      </button>
      <button
        onClick={handleMarkdown}
        className="px-4 py-2 border border-zinc-700 text-zinc-300 hover:bg-zinc-800 rounded-lg font-medium transition-colors"
      >
        ⬇ Download Markdown
      </button>
    </div>
  )
}
