import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { ArrowUp, BookOpen, Code2, FileText, Loader2, X } from 'lucide-react';

interface Props {
  onSend: (text: string) => void;
  disabled?: boolean;
}

const HELPER_PILLS = [
  {
    label: 'Summarize video',
    prompt: 'Summarize the key takeaways and main points from the indexed videos.',
    icon: FileText,
  },
  {
    label: 'Key concepts',
    prompt: 'What are the core concepts and topics explained in this content?',
    icon: BookOpen,
  },
  {
    label: 'Explain with code',
    prompt: 'Explain the core techniques shown in the video with concise code examples.',
    icon: Code2,
  },
];

export default function InputBar({ onSend, disabled }: Props) {
  const [text, setText] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 140)}px`;
  }, [text]);

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  }

  function handlePillClick(prompt: string) {
    if (disabled) return;
    onSend(prompt);
  }

  const hasText = text.trim().length > 0;

  return (
    <div className="shrink-0 px-4 pb-6 pt-2 z-20">
      <div className="mx-auto max-w-2xl">
        {/* Quick Helper Pills */}
        <div className="mb-2.5 flex items-center gap-2 overflow-x-auto py-0.5 no-scrollbar">
          {HELPER_PILLS.map((pill) => {
            const Icon = pill.icon;
            return (
              <button
                key={pill.label}
                type="button"
                disabled={disabled}
                onClick={() => handlePillClick(pill.prompt)}
                className="group flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs font-medium text-slate-400 backdrop-blur-md transition-all duration-200 hover:border-indigo-500/30 hover:bg-indigo-500/10 hover:text-indigo-200 hover:shadow-[0_0_12px_rgba(99,102,241,0.15)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title={`Ask: "${pill.prompt}"`}
              >
                <Icon size={12} className="text-slate-500 group-hover:text-indigo-400 transition-colors" />
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modern Floating Input Dock */}
        <div
          className={`input-focus-glow relative flex flex-col rounded-2xl border transition-all duration-300 backdrop-blur-2xl shadow-[0_12px_40px_rgba(0,0,0,0.6),0_1px_0_rgba(255,255,255,0.08)_inset] ${
            isFocused || (hasText && !disabled)
              ? 'border-indigo-500/40 bg-[#12131e]/95 shadow-[0_0_24px_rgba(99,102,241,0.18),0_12px_40px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.08)]'
              : 'border-white/[0.08] bg-[#11121c]/90 hover:border-white/15'
          }`}
        >
          {/* Main textarea row */}
          <div className="flex items-start gap-2.5 p-3 pb-1">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              disabled={disabled}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Ask anything about the indexed videos... (e.g. 'What are the main takeaways?')"
              className="max-h-[140px] min-h-[38px] flex-1 resize-none bg-transparent pt-1 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:opacity-50"
            />

            {/* Clear button if text exists */}
            {hasText && !disabled && (
              <button
                type="button"
                onClick={() => {
                  setText('');
                  if (textareaRef.current) textareaRef.current.style.height = 'auto';
                }}
                className="mt-1 rounded-lg p-1 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors"
                title="Clear input"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Bottom accessory bar: Keyboard hints & Send button */}
          <div className="flex items-center justify-between border-t border-white/[0.04] px-3.5 py-2">
            {/* Small keyboard hints */}
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500">
              <span className="flex items-center gap-1">
                <kbd className="rounded bg-white/[0.06] border border-white/10 px-1 py-0.5 text-slate-400 shadow-sm">
                  ⏎
                </kbd>
                <span>to send</span>
              </span>
              <span className="text-white/20">•</span>
              <span className="flex items-center gap-1">
                <kbd className="rounded bg-white/[0.06] border border-white/10 px-1 py-0.5 text-slate-400 shadow-sm">
                  ⇧⏎
                </kbd>
                <span>for newline</span>
              </span>
            </div>

            {/* Send button */}
            <button
              type="button"
              disabled={!hasText || disabled}
              onClick={handleSend}
              className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-200 ${
                disabled
                  ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/20 cursor-wait'
                  : hasText
                  ? 'bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white shadow-[0_0_16px_rgba(99,102,241,0.5)] hover:scale-105 active:scale-95 cursor-pointer'
                  : 'bg-white/[0.04] text-slate-600 border border-white/5 cursor-not-allowed'
              }`}
              title={disabled ? 'Generating answer...' : hasText ? 'Send question (Enter)' : 'Enter a question'}
            >
              {disabled ? (
                <Loader2 size={14} className="animate-spin text-indigo-300" />
              ) : (
                <ArrowUp
                  size={15}
                  className={`transition-transform duration-200 ${hasText ? 'scale-110' : ''}`}
                />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
