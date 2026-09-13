import { CSSProperties, useState, useEffect } from 'react';
import {
  BookOpen,
  Clapperboard,
  Settings as SettingsIcon,
  Cpu,
  AlertTriangle,
  FolderOpen,
  PlusCircle,
} from 'lucide-react';

import IndexedVideos from './IndexedVideos';
import IngestPanel from './IngestPanel';
import SourceLibrary from './SourceLibrary';
import SettingsModal from './SettingsModal';
import type { SourceListItem, VideoSummary } from '../types';
import { db } from '../db';
import { getHealth } from '../api/client';

interface Props {
  sourceId: string | null;
  sourceTitle?: string;
  refreshKey: number;
  onIngested: (id: string, title: string) => void;
  onSelectSource: (source: SourceListItem) => void;
  onDeleteSource?: (sourceId: string) => void;
  onSwitchSource?: () => void;
  onSelectVideo?: (video: VideoSummary) => void;
  style?: CSSProperties;
}

export default function Sidebar({
  sourceId,
  sourceTitle,
  refreshKey,
  onIngested,
  onSelectSource,
  onDeleteSource,
  onSwitchSource,
  onSelectVideo,
  style,
}: Props) {
  const [showSettings, setShowSettings] = useState(false);
  const [hasGroqKey, setHasGroqKey] = useState(true);
  const [activeTab, setActiveTab] = useState<'videos' | 'library' | 'index'>('library');

  // When sourceId changes, if non-null, set tab to 'videos'
  useEffect(() => {
    if (sourceId) {
      setActiveTab('videos');
    } else {
      setActiveTab('library');
    }
  }, [sourceId]);

  const checkKeys = async () => {
    try {
      const keyRecord = await db.keys.get('groq');
      if (keyRecord?.apiKey) {
        setHasGroqKey(true);
        return;
      }
      const health = await getHealth();
      if (health.has_groq_api_key) {
        setHasGroqKey(true);
        return;
      }
      setHasGroqKey(false);
    } catch (error) {
      console.warn('Failed to check Groq API key configuration:', error);
      try {
        const keyRecord = await db.keys.get('groq');
        setHasGroqKey(!!keyRecord?.apiKey);
      } catch {
        setHasGroqKey(false);
      }
    }
  };

  useEffect(() => {
    if (!showSettings) {
      void checkKeys();
    }
  }, [showSettings]);

  function handleSourceSelected(source: SourceListItem) {
    onSelectSource(source);
    setActiveTab('videos');
  }

  function handleIngestSuccess(id: string, title: string) {
    onIngested(id, title);
    setActiveTab('videos');
  }

  return (
    <>
      <aside
        className="relative z-20 flex shrink-0 flex-col"
        style={{
          width: '300px',
          background: 'var(--bg-surface)',
          borderRight: '1px solid var(--border-subtle)',
          ...style,
        }}
      >
        {/* App Header */}
        <header
          className="flex h-16 shrink-0 items-center gap-3 px-5"
          style={{ borderBottom: '1px solid var(--border-subtle)' }}
        >
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{
              background: 'linear-gradient(135deg, #6366F1, #06B6D4)',
              boxShadow: '0 0 16px rgba(99,102,241,0.4)',
            }}
          >
            <Clapperboard size={16} className="text-white" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">TubeRAG</span>
          <button
            onClick={() => setShowSettings(true)}
            className="ml-auto flex items-center justify-center rounded p-1.5 text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-secondary)] transition-colors"
            title="Settings"
          >
            <SettingsIcon size={16} />
          </button>
        </header>

        {/* Missing API Key Warning */}
        {!hasGroqKey && (
          <div
            onClick={() => setShowSettings(true)}
            className="mx-4 mt-3 p-2.5 bg-[#F59E0B]/10 border border-[#F59E0B]/20 rounded-xl flex gap-2.5 items-start cursor-pointer hover:bg-[#F59E0B]/15 transition-all group duration-200"
          >
            <AlertTriangle size={15} className="text-[#F59E0B] shrink-0 mt-0.5 animate-pulse" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold text-[#F59E0B] group-hover:text-[#FBBF24]">
                Missing Groq API Key
              </span>
              <span className="text-[10px] text-white/60 leading-normal">
                Click to open settings and configure your key.
              </span>
            </div>
          </div>
        )}

        {/* Floating Segmented Pill Control */}
        <div className="px-3 pt-3 pb-2 shrink-0">
          <div className="flex items-center rounded-xl bg-white/[0.03] p-1 border border-white/[0.06] shadow-inner">
            {sourceId ? (
              <>
                <button
                  onClick={() => setActiveTab('videos')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all duration-200 ${
                    activeTab === 'videos'
                      ? 'bg-indigo-600/90 text-white shadow-md shadow-indigo-600/20'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-white/[0.03]'
                  }`}
                >
                  <BookOpen size={13} />
                  <span>Videos</span>
                </button>
                <button
                  onClick={() => setActiveTab('library')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all duration-200 ${
                    activeTab === 'library'
                      ? 'bg-indigo-600/90 text-white shadow-md shadow-indigo-600/20'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-white/[0.03]'
                  }`}
                >
                  <FolderOpen size={13} />
                  <span>Library</span>
                </button>
                <button
                  onClick={() => setActiveTab('index')}
                  className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                    activeTab === 'index'
                      ? 'bg-indigo-600/90 text-white shadow-md shadow-indigo-600/20'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-white/[0.03]'
                  }`}
                  title="Index New Source"
                >
                  <PlusCircle size={13} />
                  <span>New</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setActiveTab('library')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all duration-200 ${
                    activeTab === 'library'
                      ? 'bg-indigo-600/90 text-white shadow-md shadow-indigo-600/20'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-white/[0.03]'
                  }`}
                >
                  <FolderOpen size={13} />
                  <span>Library</span>
                </button>
                <button
                  onClick={() => setActiveTab('index')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all duration-200 ${
                    activeTab === 'index'
                      ? 'bg-indigo-600/90 text-white shadow-md shadow-indigo-600/20'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-white/[0.03]'
                  }`}
                >
                  <PlusCircle size={13} />
                  <span>Index New</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tab Content */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {activeTab === 'index' && (
            <div className="flex-1 overflow-y-auto">
              <IngestPanel onIngested={handleIngestSuccess} />
            </div>
          )}

          {activeTab === 'library' && (
            <SourceLibrary
              activeSourceId={sourceId}
              refreshKey={refreshKey}
              onSelectSource={handleSourceSelected}
              onSourceDeleted={onDeleteSource}
              onGoToIndex={() => setActiveTab('index')}
            />
          )}

          {activeTab === 'videos' && sourceId && (
            <div className="flex flex-1 flex-col overflow-hidden">
              {/* Active Source Banner */}
              <div className="mx-3 my-2 flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] p-2.5">
                <div className="min-w-0 flex-1 pr-2">
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-[var(--accent-400)]">
                    Active Source
                  </span>
                  <span
                    className="block truncate text-xs font-semibold text-[var(--text-primary)]"
                    title={sourceTitle || sourceId}
                  >
                    {sourceTitle || sourceId}
                  </span>
                </div>
                {onSwitchSource && (
                  <button
                    onClick={onSwitchSource}
                    className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-[var(--text-secondary)] hover:bg-white/10 hover:text-white transition-all"
                    title="Switch to another source"
                  >
                    Switch
                  </button>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2 px-4 pb-2 pt-2">
                <BookOpen size={11} className="text-[var(--text-muted)]" />
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Videos in Source
                </span>
              </div>
              <IndexedVideos sourceId={sourceId} refreshKey={refreshKey} onSelectVideo={onSelectVideo} />
            </div>
          )}
        </div>

        {/* Footer */}
        <footer
          className="flex h-10 shrink-0 items-center justify-between px-4"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <span className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Cpu size={10} className="text-[var(--accent-400)]" />
            Local Stack Ready
          </span>
          {sourceId && (
            <button
              onClick={() => setActiveTab('library')}
              className="text-[10px] text-[var(--text-muted)] hover:text-white transition-colors"
            >
              Browse Library &rarr;
            </button>
          )}
        </footer>
      </aside>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </>
  );
}

