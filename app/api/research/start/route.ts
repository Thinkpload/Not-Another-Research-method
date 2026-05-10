import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const { topic, goal, region } = body

  if (!topic || !goal) {
    return NextResponse.json({ error: 'topic and goal are required' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('research_sessions')
    .insert({ user_id: user.id, topic, goal, region: region || null })
    .select('id')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ sessionId: data.id })
}
