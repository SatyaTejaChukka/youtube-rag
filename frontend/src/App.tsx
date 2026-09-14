import { useEffect, useState, useCallback } from 'react';

import ChatWindow from './components/ChatWindow';
import EmptyState from './components/EmptyState';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import VideoCompanion from './components/VideoCompanion';
import type { ActiveVideo, SourceListItem, VideoSummary } from './types';

export default function App() {
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [sourceTitle, setSourceTitle] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeVideo, setActiveVideo] = useState<ActiveVideo | null>(null);

  // Resizable split-view state
  const [companionWidth, setCompanionWidth] = useState(() => {
    const saved = localStorage.getItem('tuberag_companion_width');
    return saved ? Math.max(320, Math.min(750, parseInt(saved, 10))) : 420;
  });
  const [isResizing, setIsResizing] = useState(false);
  const [isPip, setIsPip] = useState(false);

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = window.innerWidth - e.clientX;
      const clamped = Math.min(750, Math.max(320, newWidth));
      setCompanionWidth(clamped);
      localStorage.setItem('tuberag_companion_width', String(clamped));
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  // Clear companion when source changes
  useEffect(() => {
    setActiveVideo(null);
    setIsPip(false);
  }, [sourceId]);

  function handleIngested(id: string, title: string) {
    setSourceId(id);
    setSourceTitle(title);
    setRefreshKey((value) => value + 1);
  }

  function handleSelectLibrarySource(source: SourceListItem) {
    setSourceId(source.source_id);
    setSourceTitle(source.title);
    setActiveVideo(null);
    setIsPip(false);
  }

  function handleSwitchSource() {
    // Safe switch / clear: does NOT delete data from server
    setSourceId(null);
    setSourceTitle('');
    setActiveVideo(null);
    setIsPip(false);
  }

  function handleSourceDeleted(deletedSourceId: string) {
    if (sourceId === deletedSourceId) {
      setSourceId(null);
      setSourceTitle('');
      setActiveVideo(null);
      setIsPip(false);
    }
    setRefreshKey((value) => value + 1);
  }

  function handleSelectSource(videoId: string, videoTitle: string, startSeconds: number) {
    setActiveVideo({ videoId, videoTitle, startSeconds });
  }

  function handleSelectVideo(video: VideoSummary) {
    setActiveVideo({ videoId: video.video_id, videoTitle: video.title, startSeconds: 0 });
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        <div
          className="absolute left-1/2 top-0 h-[500px] w-[900px] -translate-x-1/2 blur-3xl"
          style={{ background: 'radial-gradient(ellipse, rgba(99,102,241,0.08) 0%, transparent 70%)' }}
        />
        <div
          className="absolute bottom-0 right-0 h-[400px] w-[600px] blur-3xl"
          style={{ background: 'radial-gradient(ellipse, rgba(6,182,212,0.05) 0%, transparent 70%)' }}
        />
        <div
          className="absolute inset-0 opacity-[0.015]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      <Sidebar
        sourceId={sourceId}
        sourceTitle={sourceTitle}
        refreshKey={refreshKey}
        onIngested={handleIngested}
        onSelectSource={handleSelectLibrarySource}
        onDeleteSource={handleSourceDeleted}
        onSwitchSource={handleSwitchSource}
        onSelectVideo={handleSelectVideo}
        style={{ animation: 'sidebarEnter 0.5s cubic-bezier(0.22,1,0.36,1) both' }}
      />

      <main
        className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden"
        style={{ animation: 'mainEnter 0.5s cubic-bezier(0.22,1,0.36,1) 0.1s both' }}
      >
        {sourceId ? (
          <>
            <TopBar sourceTitle={sourceTitle} onSwitchSource={handleSwitchSource} />
            <div className={`relative flex min-w-0 flex-1 overflow-hidden ${isResizing ? 'select-none cursor-col-resize' : ''}`}>
              <ChatWindow
                sourceId={sourceId}
                onSelectSource={handleSelectSource}
              />

              {/* Draggable Splitter Handle between Chat and Companion */}
              {activeVideo && !isPip && (
                <div
                  onMouseDown={startResize}
                  className={`relative w-1.5 hover:w-2 transition-all cursor-col-resize shrink-0 select-none group z-20 ${
                    isResizing ? 'bg-indigo-500/60 w-2' : 'hover:bg-indigo-500/40 bg-white/[0.04]'
                  }`}
                  title="Drag to resize video pane"
                >
                  <div className="absolute inset-y-0 -left-1 -right-1" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="w-0.5 h-1 bg-white/40 rounded-full" />
                    <span className="w-0.5 h-1 bg-white/40 rounded-full" />
                    <span className="w-0.5 h-1 bg-white/40 rounded-full" />
                  </div>
                </div>
              )}

              {activeVideo && (
                <VideoCompanion
                  sourceId={sourceId}
                  activeVideo={activeVideo}
                  onClose={() => {
                    setActiveVideo(null);
                    setIsPip(false);
                  }}
                  onChangeVideo={setActiveVideo}
                  isPip={isPip}
                  onTogglePip={() => setIsPip((p) => !p)}
                  width={companionWidth}
                  isResizing={isResizing}
                />
              )}
            </div>
          </>
        ) : (
          <EmptyState onSelectSource={handleSelectLibrarySource} refreshKey={refreshKey} />
        )}
      </main>
    </div>
  );
}

