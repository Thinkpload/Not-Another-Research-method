'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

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
      const body = await res.json()
      setError(body.error ?? 'Something went wrong')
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
            <input
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g. Electric vehicle charging infrastructure in Europe"
              required
              className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300">
              Research Goal *
            </label>
            <textarea
              value={goal}
              onChange={e => setGoal(e.target.value)}
              placeholder="e.g. Identify market opportunities for a new B2B charging solution"
              required
              className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-500 min-h-24 resize-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300">
              Region / Segment <span className="text-zinc-500">(optional)</span>
            </label>
            <input
              value={region}
              onChange={e => setRegion(e.target.value)}
              placeholder="e.g. Western Europe, SMB segment"
              className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-500"
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading || !topic || !goal}
            className="w-full px-4 py-3 bg-white text-zinc-950 rounded-lg font-semibold hover:bg-zinc-200 transition-colors disabled:opacity-50"
          >
            {loading ? 'Starting Research...' : '🔍 Start Research'}
          </button>
        </form>
      </div>
    </main>
  )
}
