import type { Source } from '@/types/research'

interface Props {
  sources: Source[]
}

export function SourcesList({ sources }: Props) {
  if (!sources.length) return null

  return (
    <div className="mt-4 p-4 bg-zinc-900 rounded-xl border border-zinc-800">
      <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
        Sources
      </div>
      <ul className="space-y-1.5">
        {sources.map((source, i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            <span className="text-zinc-600 shrink-0 mt-0.5">{i + 1}.</span>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 underline break-all transition-colors"
            >
              {source.title || source.url}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
