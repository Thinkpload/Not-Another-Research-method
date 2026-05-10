import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: session, error } = await supabase
    .from('research_sessions')
    .select('*, steps:research_steps(*)')
    .eq('id', id)
    .eq('user_id', user.id)
    .order('step_number', { referencedTable: 'research_steps' })
    .single()

  if (error || !session) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json(session)
}
