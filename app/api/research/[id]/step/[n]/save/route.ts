import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; n: string }> }
) {
  const { id, n } = await params
  const stepNumber = parseInt(n, 10)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: session } = await supabase
    .from('research_sessions')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { content, sources } = await request.json()

  const { error } = await supabase
    .from('research_steps')
    .upsert({
      session_id: id,
      step_number: stepNumber,
      content,
      sources,
      completed_at: new Date().toISOString(),
    }, { onConflict: 'session_id,step_number' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (stepNumber === 6) {
    await supabase
      .from('research_sessions')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', id)
  }

  return NextResponse.json({ ok: true })
}
