const PERPLEXITY_API_URL = 'https://api.perplexity.ai/chat/completions'

export interface PerplexityMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export async function streamPerplexity(
  messages: PerplexityMessage[]
): Promise<ReadableStream<Uint8Array>> {
  const response = await fetch(PERPLEXITY_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'sonar-pro',
      messages,
      stream: true,
      max_tokens: 4000,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Perplexity API error ${response.status}: ${error}`)
  }

  return response.body!
}

// Parse SSE chunks from Perplexity stream into text deltas
export function parseSSEStream(
  stream: ReadableStream<Uint8Array>
): ReadableStream<string> {
  const decoder = new TextDecoder()
  const reader = stream.getReader()

  return new ReadableStream<string>({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          controller.close()
          return
        }

        const text = decoder.decode(value, { stream: true })
        const lines = text.split('\n')

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') {
            controller.close()
            return
          }
          try {
            const json = JSON.parse(data)
            const delta = json.choices?.[0]?.delta?.content
            if (delta) controller.enqueue(delta)
          } catch {
            // Ignore malformed chunks
          }
        }
      }
    },
    cancel() {
      reader.cancel()
    },
  })
}
