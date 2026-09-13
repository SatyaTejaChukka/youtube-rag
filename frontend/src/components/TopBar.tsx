import { ArrowLeftRight } from 'lucide-react';

interface Props {
  sourceTitle: string;
  onSwitchSource: () => void;
}

export default function TopBar({ sourceTitle, onSwitchSource }: Props) {
  return (
    <header
      className="z-30 flex h-14 shrink-0 items-center justify-between px-6"
      style={{
        background: 'rgba(13,13,20,0.8)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className="h-2 w-2 shrink-0 rounded-full"
          style={{
            animation: 'glowPulse 2s ease-in-out infinite',
            background: 'var(--success)',
            boxShadow: '0 0 8px rgba(16,185,129,0.6)',
          }}
        />
        <span className="shrink-0 text-sm text-[var(--text-secondary)]">Asking about</span>
        <span className="line-clamp-1 max-w-md truncate text-sm font-semibold text-[var(--text-primary)]" title={sourceTitle}>
          {sourceTitle}
        </span>
      </div>

      <button
        onClick={onSwitchSource}
        className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-white/10 hover:text-white transition-all shadow-sm"
        title="Switch source or return to library"
        type="button"
      >
        <ArrowLeftRight size={13} className="text-indigo-400" />
        <span>Switch Source</span>
      </button>
    </header>
  );
}

