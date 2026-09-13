import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  Layers,
  ListVideo,
  Search,
  Trash2,
  Users,
  Video,
  X,
  AlertTriangle,
  Loader2,
} from 'lucide-react';

import { deleteSource, listSources } from '../api/client';
import type { SourceListItem } from '../types';

interface Props {
  activeSourceId: string | null;
  refreshKey?: number;
  onSelectSource: (source: SourceListItem) => void;
  onSourceDeleted?: (sourceId: string) => void;
  onGoToIndex?: () => void;
}

export default function SourceLibrary({
  activeSourceId,
  refreshKey = 0,
  onSelectSource,
  onSourceDeleted,
  onGoToIndex,
}: Props) {
  const [sources, setSources] = useState<SourceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceToDelete, setSourceToDelete] = useState<SourceListItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    listSources()
      .then((data) => {
        if (!cancelled) {
          setSources(data);
        }
      })
      .catch((err) => {
        console.warn('Failed to load sources library:', err);
        if (!cancelled) {
          setSources([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  async function handleDeleteConfirm() {
    if (!sourceToDelete) return;
    setIsDeleting(true);
    try {
      await deleteSource(sourceToDelete.source_id);
      setSources((prev) => prev.filter((s) => s.source_id !== sourceToDelete.source_id));
      onSourceDeleted?.(sourceToDelete.source_id);
      setSourceToDelete(null);
    } catch (err) {
      console.error('Failed to delete source:', err);
    } finally {
      setIsDeleting(false);
    }
  }

  const filteredSources = sources.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.title.toLowerCase().includes(q) ||
      (s.channel_title && s.channel_title.toLowerCase().includes(q)) ||
      s.source_type.toLowerCase().includes(q)
    );
  });

  const getSourceBadge = (type: string) => {
    switch (type) {
      case 'channel':
      case 'channel_handle':
        return {
          icon: <Users size={11} className="text-emerald-400" />,
          label: 'Channel',
          classes: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
        };
      case 'playlist':
        return {
          icon: <ListVideo size={11} className="text-blue-400" />,
          label: 'Playlist',
          classes: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
        };
      case 'batch':
        return {
          icon: <Layers size={11} className="text-purple-400" />,
          label: 'Batch',
          classes: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
        };
      default:
        return {
          icon: <Video size={11} className="text-amber-400" />,
          label: 'Video',
          classes: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
        };
    }
  };

  const formatRelativeTime = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      const diffSecs = Math.floor((Date.now() - date.getTime()) / 1000);
      if (diffSecs < 60) return 'just now';
      const diffMins = Math.floor(diffSecs / 60);
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Search Bar */}
      {sources.length > 0 && (
        <div className="px-3 pb-2.5 pt-1">
          <div className="relative flex items-center">
            <Search size={13} className="pointer-events-none absolute left-3 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search library..."
              className="w-full rounded-xl border border-white/5 bg-white/[0.03] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all focus:border-indigo-500/50 focus:bg-white/[0.06] focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 text-[var(--text-muted)] hover:text-white"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Sources List */}
      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
        {loading ? (
          <div className="space-y-2 pt-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="flex animate-pulse flex-col gap-2 rounded-2xl border border-white/5 bg-white/[0.02] p-2.5"
              >
                <div className="flex items-center gap-3">
                  <div className="h-12 w-20 shrink-0 rounded-lg bg-white/5" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-3/4 rounded bg-white/10" />
                    <div className="h-2.5 w-1/2 rounded bg-white/5" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : sources.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.03] text-[var(--text-muted)] border border-white/5 shadow-inner">
              <FolderOpen size={20} className="text-indigo-400/80" />
            </div>
            <p className="text-xs font-semibold text-[var(--text-primary)]">Library is empty</p>
            <p className="mt-1 text-[11px] text-[var(--text-muted)] max-w-[200px] leading-relaxed">
              Index a YouTube video, playlist, or channel to build your collection.
            </p>
            {onGoToIndex && (
              <button
                onClick={onGoToIndex}
                className="mt-4 rounded-xl bg-indigo-600/25 border border-indigo-500/30 px-3.5 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-600/40 hover:text-white transition-all shadow-sm"
              >
                Index First Source
              </button>
            )}
          </div>
        ) : filteredSources.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
            No sources match &ldquo;{searchQuery}&rdquo;
          </div>
        ) : (
          filteredSources.map((source, index) => {
            const isActive = activeSourceId === source.source_id;
            const badge = getSourceBadge(source.source_type);
            const timeAgo = formatRelativeTime(source.last_indexed_at);

            return (
              <div
                key={source.source_id}
                onClick={() => onSelectSource(source)}
                className={`group relative flex flex-col rounded-2xl border p-2.5 transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'border-indigo-500/50 bg-indigo-500/[0.09] shadow-[0_0_20px_rgba(99,102,241,0.18)] ring-1 ring-indigo-500/30'
                    : 'border-white/[0.06] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.045] hover:shadow-lg'
                }`}
                style={{ animation: `fadeSlideIn 0.25s ease-out ${index * 0.04}s both` }}
              >
                <div className="flex items-start gap-2.5">
                  {/* 16:9 Thumbnail preview */}
                  <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black/60 shadow-sm">
                    {source.thumbnail_url ? (
                      <img
                        src={source.thumbnail_url}
                        alt={source.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-950/50 to-slate-900">
                        {badge.icon}
                      </div>
                    )}
                    {/* Video Count Tag */}
                    <span className="absolute bottom-1 right-1 flex items-center rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-mono font-medium text-white/90 backdrop-blur-sm border border-white/10">
                      {source.video_count} {source.video_count === 1 ? 'vid' : 'vids'}
                    </span>
                  </div>

                  {/* Metadata */}
                  <div className="min-w-0 flex-1">
                    <h4
                      className="truncate text-xs font-semibold text-[var(--text-primary)] group-hover:text-indigo-200 transition-colors leading-snug"
                      title={source.title}
                    >
                      {source.title}
                    </h4>

                    {source.channel_title && (
                      <p className="truncate text-[10px] text-[var(--text-secondary)] mt-0.5">
                        {source.channel_title}
                      </p>
                    )}

                    <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                      {/* Type badge */}
                      <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-medium ${badge.classes}`}>
                        {badge.icon}
                        <span>{badge.label}</span>
                      </span>

                      {timeAgo && (
                        <span className="text-[10px] text-[var(--text-muted)] font-mono">
                          • {timeAgo}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions / Status */}
                  <div className="shrink-0 flex items-center">
                    {isActive ? (
                      <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                        <CheckCircle2 size={11} />
                        Active
                      </span>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSourceToDelete(source);
                        }}
                        className="opacity-0 group-hover:opacity-100 rounded-lg p-1.5 text-white/40 hover:bg-red-500/10 hover:text-red-400 transition-all"
                        title="Delete source"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>


      {/* Confirmation Modal for Permanent Deletion */}
      {sourceToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#12121a] p-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
                <AlertTriangle size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">Delete Indexed Source?</h3>
                <p className="text-xs text-white/60 line-clamp-1 mt-0.5">{sourceToDelete.title}</p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-white/60">
              This will permanently remove this source, its transcripts, and its vector embeddings from the server.
            </p>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setSourceToDelete(null)}
                className="rounded-lg border border-white/10 px-3.5 py-1.5 text-xs font-medium text-white/70 hover:bg-white/5 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteConfirm}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500 transition-colors disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={12} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={12} />
                    Delete Source
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
