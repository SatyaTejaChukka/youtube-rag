import { useEffect, useState } from 'react';
import { Film, FolderOpen, ArrowRight } from 'lucide-react';

import { listSources } from '../api/client';
import type { SourceListItem } from '../types';

interface Props {
  onSelectSource?: (source: SourceListItem) => void;
  refreshKey?: number;
}

const FEATURE_PILLS = ['Timestamped references', 'Grounded answers only', 'Any public source', 'Clickable video clips'];

export default function EmptyState({ onSelectSource, refreshKey = 0 }: Props) {
  const [sources, setSources] = useState<SourceListItem[]>([]);

  useEffect(() => {
    listSources()
      .then((data) => setSources(data.slice(0, 4)))
      .catch(() => setSources([]));
  }, [refreshKey]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-8 text-center overflow-y-auto py-8">
      <div className="relative mb-6" style={{ animation: 'gentleFloat 4s ease-in-out infinite' }}>
        <div
          className="absolute inset-0 rounded-3xl"
          style={{
            animation: 'glowExpand 4s ease-in-out infinite',
            background: 'rgba(99,102,241,0.15)',
            filter: 'blur(24px)',
            transform: 'scale(1.5)',
          }}
        />
        <div
          className="relative flex h-20 w-20 items-center justify-center rounded-3xl"
          style={{
            background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(6,182,212,0.10))',
            border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          <Film size={32} style={{ color: 'var(--accent-300)' }} />
        </div>
      </div>

      <h2 className="delay-1 fade-in-up mb-2.5 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
        Your videos, <span className="gradient-text">answering back</span>
      </h2>
      <p className="delay-2 fade-in-up mb-6 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
        Paste a YouTube channel, playlist, or video link in the sidebar to index transcripts. Then ask any question and TubeRAG
        retrieves exactly where the answer lives.
      </p>

      {/* Quick Select Saved Sources */}
      {sources.length > 0 && onSelectSource && (
        <div className="delay-3 fade-in-up mb-6 w-full max-w-md">
          <div className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
            <FolderOpen size={12} className="text-indigo-400" />
            <span>Or continue with an indexed source:</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {sources.map((s) => (
              <button
                key={s.source_id}
                onClick={() => onSelectSource(s)}
                className="group flex items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.02] p-2 text-left hover:border-indigo-500/30 hover:bg-indigo-500/[0.06] transition-all"
              >
                {s.thumbnail_url ? (
                  <img
                    src={s.thumbnail_url}
                    alt={s.title}
                    className="h-9 w-12 rounded object-cover border border-white/10 shrink-0"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded bg-indigo-950/40 border border-white/10 text-indigo-400">
                    <Film size={14} />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-[var(--text-primary)] group-hover:text-indigo-200 transition-colors">
                    {s.title}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {s.video_count} video{s.video_count !== 1 ? 's' : ''}
                  </span>
                </div>
                <ArrowRight size={12} className="text-[var(--text-muted)] group-hover:text-indigo-300 group-hover:translate-x-0.5 transition-all shrink-0 mr-1" />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="delay-3 fade-in-up flex flex-wrap justify-center gap-2">
        {FEATURE_PILLS.map((feature) => (
          <span
            key={feature}
            className="rounded-full border px-3 py-1 text-[11px] font-medium"
            style={{
              background: 'rgba(99,102,241,0.08)',
              borderColor: 'rgba(99,102,241,0.18)',
              color: 'var(--accent-300)',
            }}
          >
            {feature}
          </span>
        ))}
      </div>
    </div>
  );
}

