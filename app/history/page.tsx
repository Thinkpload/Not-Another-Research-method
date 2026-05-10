export const dynamic = 'force-dynamic'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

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
        <Link
          href="/new"
          className="px-4 py-2 bg-white text-zinc-950 rounded-lg font-semibold hover:bg-zinc-200 transition-colors text-sm"
        >
          + New Research
        </Link>
      </div>

      {!sessions?.length && (
        <div className="text-center text-zinc-400 py-16">
          <p className="text-lg mb-4">No research yet.</p>
          <Link
            href="/new"
            className="px-4 py-2 bg-white text-zinc-950 rounded-lg font-semibold hover:bg-zinc-200 transition-colors"
          >
            Start your first research
          </Link>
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
                <span
                  className={`px-2 py-1 rounded text-xs font-medium ${
                    session.status === 'completed'
                      ? 'bg-emerald-900 text-emerald-300'
                      : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {session.status === 'completed' ? '✓ Complete' : 'In Progress'}
                </span>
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
