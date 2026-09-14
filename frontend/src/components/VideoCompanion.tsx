import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  X,
  Search,
  ChevronDown,
  Film,
  Loader2,
  PictureInPicture2,
  Maximize2,
  ChevronUp,
} from 'lucide-react';

import { getVideoChunks, getSources } from '../api/client';
import type { ActiveVideo, VideoChunk, VideoSummary } from '../types';

interface Props {
  sourceId: string;
  activeVideo: ActiveVideo;
  onClose: () => void;
  onChangeVideo: (video: ActiveVideo) => void;
  isPip: boolean;
  onTogglePip: () => void;
  width?: number;
  isResizing?: boolean;
}

export default function VideoCompanion({
  sourceId,
  activeVideo,
  onClose,
  onChangeVideo,
  isPip,
  onTogglePip,
  width = 420,
  isResizing = false,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Track what's actually loaded in the iframe to avoid unnecessary reloads
  const loadedVideoIdRef = useRef<string>('');
  const [iframeSrc, setIframeSrc] = useState('');

  // Transcript state
  const [chunks, setChunks] = useState<VideoChunk[]>([]);
  const [chunksLoading, setChunksLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChunkIndex, setActiveChunkIndex] = useState<number | null>(null);
  const activeChunkRef = useRef<HTMLButtonElement>(null);

  // PiP mode: option to expand full transcript drawer in floating mode
  const [pipShowTranscript, setPipShowTranscript] = useState(false);

  // Player time tracking (from YouTube postMessage API)
  const [playerCurrentTime, setPlayerCurrentTime] = useState(0);
  // Distinguish auto-follow scroll (nearest) from user-click scroll (center)
  const scrollBehaviorRef = useRef<'center' | 'nearest'>('nearest');

  // Video selector state
  const [videos, setVideos] = useState<VideoSummary[]>([]);
  const [selectorOpen, setSelectorOpen] = useState(false);

  // ── Build the YouTube embed URL ──────────────────────────────────────────
  function buildSrc(videoId: string, startSeconds: number) {
    const start = Math.max(0, Math.floor(startSeconds));
    return `https://www.youtube.com/embed/${videoId}?enablejsapi=1&autoplay=1&start=${start}&rel=0&modestbranding=1`;
  }

  // ── postMessage seek (same-video, no reload) ────────────────────────────
  const seekTo = useCallback((seconds: number) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: 'seekTo', args: [Math.floor(seconds), true] }),
      '*',
    );
  }, []);

  // ── React to activeVideo prop changes ──────────────────────────────────
  useEffect(() => {
    if (!activeVideo) return;

    if (loadedVideoIdRef.current === activeVideo.videoId) {
      // Same video already in player → just seek
      seekTo(activeVideo.startSeconds);
    } else {
      // Different video → reload iframe
      loadedVideoIdRef.current = activeVideo.videoId;
      setIframeSrc(buildSrc(activeVideo.videoId, activeVideo.startSeconds));
      setActiveChunkIndex(null);
      setPlayerCurrentTime(0);
      setSearchQuery('');
      loadChunks(activeVideo.videoId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVideo]);

  // ── Load transcript chunks ─────────────────────────────────────────────
  async function loadChunks(videoId: string) {
    setChunksLoading(true);
    setChunks([]);
    try {
      const data = await getVideoChunks(sourceId, videoId);
      setChunks(data);
    } catch {
      setChunks([]);
    } finally {
      setChunksLoading(false);
    }
  }

  // ── Load video list for selector ───────────────────────────────────────
  useEffect(() => {
    getSources(sourceId)
      .then((src) => setVideos(src.videos.filter((v) => v.transcript_available)))
      .catch(() => setVideos([]));
  }, [sourceId]);

  // ── YouTube postMessage: receive continuous currentTime updates ──────────
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data.event === 'ready') {
          // Ask YouTube to send periodic infoDelivery events
          iframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({ event: 'listening', id: 1 }),
            '*',
          );
        } else if (data.event === 'infoDelivery' && typeof data.info?.currentTime === 'number') {
          setPlayerCurrentTime(data.info.currentTime);
        }
      } catch {
        // ignore malformed messages
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // ── Derive the active chunk index from playerCurrentTime ─────────────────
  const autoChunkIndex = useMemo(() => {
    if (chunks.length === 0 || playerCurrentTime <= 0) return null;
    let idx: number | null = null;
    for (const chunk of chunks) {
      if (chunk.start_seconds <= playerCurrentTime) idx = chunk.chunk_index;
      else break;
    }
    return idx;
  }, [chunks, playerCurrentTime]);

  // Push auto-derived chunk index → activeChunkIndex (auto-follow)
  useEffect(() => {
    if (autoChunkIndex !== null && autoChunkIndex !== activeChunkIndex) {
      scrollBehaviorRef.current = 'nearest'; // gentle, non-intrusive scroll
      setActiveChunkIndex(autoChunkIndex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoChunkIndex]);

  // Active chunk object
  const activeChunk = useMemo(() => {
    if (activeChunkIndex === null) return null;
    return chunks.find((c) => c.chunk_index === activeChunkIndex) || null;
  }, [chunks, activeChunkIndex]);

  // ── Transcript chunk click (user-initiated) ───────────────────────────
  function handleChunkClick(chunk: VideoChunk) {
    scrollBehaviorRef.current = 'center'; // scroll user's choice into center view
    setActiveChunkIndex(chunk.chunk_index);
    seekTo(chunk.start_seconds);
  }

  // ── Scroll active chunk into view ─────────────────────────────────────
  useEffect(() => {
    activeChunkRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: scrollBehaviorRef.current,
    });
  }, [activeChunkIndex]);

  // ── Video selector ─────────────────────────────────────────────────────
  function handleVideoSelect(video: VideoSummary) {
    setSelectorOpen(false);
    if (video.video_id === activeVideo.videoId) return;
    onChangeVideo({ videoId: video.video_id, videoTitle: video.title, startSeconds: 0 });
  }

  // ── Filtered chunks ────────────────────────────────────────────────────
  const filteredChunks = searchQuery.trim()
    ? chunks.filter((c) => c.text.toLowerCase().includes(searchQuery.toLowerCase()))
    : chunks;

  // ──────────────────────────────────────────────────────────────────────────
  // FLOATING PICTURE-IN-PICTURE (PiP) MODE
  // ──────────────────────────────────────────────────────────────────────────
  if (isPip) {
    return (
      <aside
        className="fixed bottom-6 right-6 z-40 w-84 md:w-96 rounded-2xl border border-white/15 bg-[#0C0D14]/95 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-2xl overflow-hidden flex flex-col transition-all duration-300 animate-in zoom-in-95"
        style={{ border: '1px solid rgba(255, 255, 255, 0.12)' }}
      >
        {/* Compact PiP Header */}
        <header className="flex h-10 shrink-0 items-center justify-between border-b border-white/[0.08] bg-white/[0.03] px-3">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-2">
            <Film size={12} className="shrink-0 text-indigo-400" />
            <span
              className="truncate text-xs font-medium text-white/90"
              title={activeVideo.videoTitle}
            >
              {activeVideo.videoTitle}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onTogglePip}
              title="Dock to side pane"
              type="button"
              className="flex h-6 w-6 items-center justify-center rounded-md text-white/60 hover:bg-white/[0.08] hover:text-white transition-colors"
            >
              <Maximize2 size={13} />
            </button>
            <button
              onClick={onClose}
              title="Close player"
              type="button"
              className="flex h-6 w-6 items-center justify-center rounded-md text-white/60 hover:bg-white/[0.08] hover:text-white transition-colors"
            >
              <X size={13} />
            </button>
          </div>
        </header>

        {/* Video Player */}
        <div className="relative shrink-0 bg-black pt-[56.25%]">
          {iframeSrc && (
            <iframe
              ref={iframeRef}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              src={iframeSrc}
              className="absolute inset-0 h-full w-full border-0"
              title={activeVideo.videoTitle}
            />
          )}
        </div>

        {/* Live Transcript Ticker / Subtitle */}
        <div className="border-t border-white/[0.08] bg-white/[0.02] p-2.5">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-0.5 h-3">
                <span className="w-0.5 h-2 bg-indigo-400 rounded-full animate-pulse" />
                <span className="w-0.5 h-3 bg-cyan-400 rounded-full animate-pulse" />
                <span className="w-0.5 h-1.5 bg-indigo-400 rounded-full animate-pulse" />
              </div>
              <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">
                {activeChunk ? activeChunk.timestamp_label : 'Syncing'}
              </span>
            </div>

            <button
              onClick={() => setPipShowTranscript(!pipShowTranscript)}
              className="inline-flex items-center gap-1 text-[10px] text-white/50 hover:text-white/80 transition-colors"
              type="button"
            >
              <span>{pipShowTranscript ? 'Hide' : 'Full Transcript'}</span>
              {pipShowTranscript ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
            </button>
          </div>

          <p className="text-[11px] text-white/80 line-clamp-2 italic leading-relaxed">
            {activeChunk ? `"${activeChunk.text}"` : 'Audio transcript will highlight here as video plays.'}
          </p>
        </div>

        {/* Collapsible Transcript List Drawer in PiP */}
        {pipShowTranscript && (
          <div className="max-h-48 overflow-y-auto border-t border-white/[0.08] bg-black/40 p-2 space-y-1">
            {chunks.map((chunk) => {
              const isActive = chunk.chunk_index === activeChunkIndex;
              return (
                <button
                  key={chunk.chunk_index}
                  ref={isActive ? activeChunkRef : undefined}
                  onClick={() => handleChunkClick(chunk)}
                  type="button"
                  className={`w-full flex items-start gap-2 p-1.5 rounded-lg text-left transition-all ${
                    isActive
                      ? 'border border-indigo-500/40 bg-indigo-500/15 text-white'
                      : 'border border-transparent text-white/60 hover:bg-white/5 hover:text-white/80'
                  }`}
                >
                  <span className="text-[9px] font-mono text-indigo-400 shrink-0">
                    {chunk.timestamp_label}
                  </span>
                  <span className="text-[10px] line-clamp-2 leading-tight">
                    {chunk.text}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </aside>
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // DOCKED SIDE-PANE MODE (DEFAULT)
  // ──────────────────────────────────────────────────────────────────────────
  return (
    <aside
      className="relative z-10 flex shrink-0 flex-col overflow-hidden h-full border-l border-white/[0.08] bg-[#0c0d14]/95 backdrop-blur-xl"
      style={{
        width: `${width}px`,
        animation: 'panelSlideIn 0.35s cubic-bezier(0.22,1,0.36,1) both',
      }}
    >
      {/* ── Header ── */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2.5 px-4 border-b border-white/[0.08] bg-white/[0.02]">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Film size={15} className="shrink-0 text-indigo-400" />
          <span
            className="truncate text-[13px] font-semibold text-white/95"
            title={activeVideo.videoTitle}
          >
            {activeVideo.videoTitle}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white"
            onClick={onTogglePip}
            title="Picture in Picture"
            type="button"
          >
            <PictureInPicture2 size={15} />
          </button>
          <button
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white"
            onClick={onClose}
            title="Close companion"
            type="button"
          >
            <X size={15} />
          </button>
        </div>
      </header>

      {/* ── YouTube iframe ── */}
      <div className="shrink-0 bg-black relative" style={{ paddingTop: '56.25%' }}>
        {iframeSrc && (
          <iframe
            ref={iframeRef}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            src={iframeSrc}
            className={`absolute inset-0 h-full w-full border-0 ${isResizing ? 'pointer-events-none' : ''}`}
            title={activeVideo.videoTitle}
          />
        )}
      </div>

      {/* ── Video Selector ── */}
      {videos.length > 1 && (
        <div className="shrink-0 px-3 py-2.5 border-b border-white/[0.08] bg-white/[0.01]">
          <div className="relative">
            <button
              className="flex w-full items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left transition-colors hover:border-white/15"
              onClick={() => setSelectorOpen((o) => !o)}
              type="button"
            >
              <span className="min-w-0 flex-1 truncate text-xs text-white/70">
                {activeVideo.videoTitle}
              </span>
              <ChevronDown
                size={13}
                className={`shrink-0 text-white/40 transition-transform ${selectorOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {selectorOpen && (
              <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-[#12131C] shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl">
                {videos.map((v) => (
                  <button
                    key={v.video_id}
                    className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06] ${
                      v.video_id === activeVideo.videoId ? 'text-indigo-300 bg-indigo-500/10' : 'text-white/70'
                    }`}
                    onClick={() => handleVideoSelect(v)}
                    type="button"
                  >
                    {v.thumbnail_url && (
                      <img
                        alt=""
                        className="h-8 w-14 shrink-0 rounded-md object-cover opacity-80"
                        src={v.thumbnail_url}
                      />
                    )}
                    <span className="line-clamp-2 text-xs leading-snug">{v.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Transcript Header + Search ── */}
      <div className="shrink-0 px-3.5 pb-2.5 pt-3 border-b border-white/[0.08] bg-white/[0.01]">
        <div className="flex items-center justify-between mb-2">
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">
            Interactive Transcript
          </p>
          {activeChunk && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[10px] font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live Sync</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 focus-within:border-indigo-500/50 transition-colors">
          <Search size={12} className="shrink-0 text-white/40" />
          <input
            className="flex-1 bg-transparent text-xs text-white placeholder:text-white/30 focus:outline-none"
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search within spoken transcript..."
            type="text"
            value={searchQuery}
          />
        </div>
      </div>

      {/* ── Transcript List ── */}
      <div className="flex-1 overflow-y-auto">
        {chunksLoading && (
          <div className="flex items-center justify-center gap-2 py-10 text-white/40">
            <Loader2 size={15} className="animate-spin text-indigo-400" />
            <span className="text-xs">Loading transcript passages…</span>
          </div>
        )}

        {!chunksLoading && chunks.length === 0 && (
          <p className="px-4 py-8 text-center text-xs italic text-white/40">
            No transcript available for this video.
          </p>
        )}

        {!chunksLoading && filteredChunks.length === 0 && chunks.length > 0 && (
          <p className="px-4 py-8 text-center text-xs italic text-white/40">
            No matching transcript sections for "{searchQuery}"
          </p>
        )}

        {!chunksLoading && filteredChunks.length > 0 && (
          <div className="space-y-1 p-2.5">
            {filteredChunks.map((chunk) => {
              const isActive = chunk.chunk_index === activeChunkIndex;
              return (
                <button
                  key={chunk.chunk_index}
                  ref={isActive ? activeChunkRef : undefined}
                  className={`group flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all duration-150 ${
                    isActive
                      ? 'border border-indigo-500/50 bg-indigo-500/15 shadow-[0_0_15px_rgba(99,102,241,0.12)]'
                      : 'border border-transparent hover:border-white/[0.06] hover:bg-white/[0.03]'
                  }`}
                  onClick={() => handleChunkClick(chunk)}
                  type="button"
                >
                  <div className="flex flex-col items-center gap-1 mt-0.5 shrink-0">
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-semibold transition-colors ${
                        isActive
                          ? 'bg-indigo-500/40 text-indigo-200 border border-indigo-500/30'
                          : 'bg-white/[0.06] text-white/50 group-hover:bg-white/10 group-hover:text-white/80'
                      }`}
                    >
                      {chunk.timestamp_label}
                    </span>

                    {/* Equalizer animation when active */}
                    {isActive && (
                      <div className="flex items-end gap-0.5 h-2.5">
                        <span className="w-0.5 h-2 bg-indigo-400 rounded-full animate-[pulse_0.8s_ease-in-out_infinite]" />
                        <span className="w-0.5 h-3 bg-cyan-400 rounded-full animate-[pulse_0.6s_ease-in-out_infinite]" />
                        <span className="w-0.5 h-1.5 bg-indigo-400 rounded-full animate-[pulse_1.0s_ease-in-out_infinite]" />
                      </div>
                    )}
                  </div>

                  <span
                    className={`line-clamp-3 text-xs leading-relaxed transition-colors ${
                      isActive ? 'text-white font-medium' : 'text-white/70 group-hover:text-white/90'
                    }`}
                  >
                    {chunk.text}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
