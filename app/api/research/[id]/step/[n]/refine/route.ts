import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { streamPerplexity, parseSSEStream } from '@/lib/perplexity/client'
import { buildStepMessages } from '@/lib/perplexity/prompts'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; n: string }> }
) {
  const { id, n } = await params
  const stepNumber = parseInt(n, 10)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { data: session } = await supabase
    .from('research_sessions')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!session) return new Response('Not found', { status: 404 })

  const { instruction } = await request.json()
  if (!instruction) return new Response('instruction required', { status: 400 })

  const messages = buildStepMessages(
    stepNumber,
    { topic: session.topic, goal: session.goal, region: session.region },
    instruction
  )

  const rawStream = await streamPerplexity(messages)
  const textStream = parseSSEStream(rawStream)
  const encoder = new TextEncoder()

  const outputStream = new ReadableStream({
    async pull(controller) {
      const reader = textStream.getReader()
      while (true) {
        const { done, value } = await reader.read()
        if (done) { controller.close(); return }
        controller.enqueue(encoder.encode(value))
      }
    },
  })

  return new Response(outputStream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'Cache-Control': 'no-cache',
    },
  })
}
