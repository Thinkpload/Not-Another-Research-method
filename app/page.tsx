export const dynamic = 'force-dynamic'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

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
          <Link
            href="/auth"
            className="px-6 py-3 bg-white text-zinc-950 rounded-lg font-semibold hover:bg-zinc-200 transition-colors"
          >
            Get Started
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl text-sm text-zinc-400 mt-8">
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
