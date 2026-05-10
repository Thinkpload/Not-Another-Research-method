export const dynamic = 'force-dynamic'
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
