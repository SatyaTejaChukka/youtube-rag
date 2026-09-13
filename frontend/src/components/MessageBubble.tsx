import { useState } from 'react';
import { Brain, Check, Copy, RotateCw, Zap } from 'lucide-react';

import type { Message } from '../types';
import SourceList from './SourceList';
import Markdown from './Markdown';

interface Props {
  message: Message;
  index: number;
  onSelectSource?: (videoId: string, videoTitle: string, startSeconds: number) => void;
  onRegenerate?: (messageId: string) => void;
}

export default function MessageBubble({ message, index, onSelectSource, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  const contentLower = message.content.toLowerCase();
  const isNotFound = 
    contentLower.includes("couldn't find") ||
    contentLower.includes("could not find") ||
    contentLower.includes("no information") ||
    contentLower.includes("not mentioned") ||
    contentLower.includes("not found in");

  async function handleCopyAnswer() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = document.createElement('textarea');
      el.value = message.content;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div
      className="flex flex-col gap-2.5"
      style={{
        animation: isUser
          ? 'userMessageIn 0.4s cubic-bezier(0.22,1,0.36,1) both'
          : 'assistantMessageIn 0.4s cubic-bezier(0.22,1,0.36,1) both',
        animationDelay: `${index * 0.04}s`,
      }}
    >
      <div className={`flex items-end gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
        {!isUser && (
          <div className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/8 bg-gradient-to-br from-indigo-500/20 to-cyan-500/20">
            <Brain size={12} className="text-[var(--accent-400)]" />
          </div>
        )}

        <div
          className={`max-w-[85%] text-sm leading-relaxed ${
            isUser
              ? 'rounded-[18px_18px_4px_18px] bg-gradient-to-br from-[#6366F1] to-[#4F46E5] px-4 py-3 text-white shadow-[0_4px_16px_rgba(99,102,241,0.3)] whitespace-pre-wrap'
              : 'rounded-[4px_18px_18px_18px] border border-white/8 bg-[#191926] px-4 py-3.5 text-[var(--text-primary)] shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_8px_24px_rgba(0,0,0,0.4)]'
          }`}
        >
          {isUser ? message.content : <Markdown content={message.content} />}
        </div>
      </div>

      {/* Assistant Message Actions & Search Latency Badge */}
      {!isUser && (
        <div className="ml-10 flex flex-wrap items-center gap-2 pt-0.5">
          {/* Latency & Model Badge */}
          {message.retrievalMs !== undefined && (
            <div className="flex items-center gap-1.5 rounded-full border border-white/8 bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-mono text-slate-400 backdrop-blur-sm">
              <Zap size={10} className="text-amber-400 fill-amber-400/20" />
              <span className="font-semibold text-slate-300">{message.retrievalMs}ms</span>
              <span className="text-slate-500">retrieval</span>
              {message.model && (
                <>
                  <span className="text-white/20">•</span>
                  <span className="text-slate-400">{message.model}</span>
                </>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCopyAnswer}
              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all duration-150 ${
                copied
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-transparent text-[var(--text-muted)] hover:border-white/10 hover:bg-white/5 hover:text-[var(--text-secondary)]'
              }`}
              title="Copy answer markdown"
            >
              {copied ? (
                <>
                  <Check size={12} className="text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy size={12} />
                  <span>Copy Answer</span>
                </>
              )}
            </button>

            {onRegenerate && (
              <button
                type="button"
                onClick={() => onRegenerate(message.id)}
                className="flex items-center gap-1.5 rounded-lg border border-transparent px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:border-white/10 hover:bg-white/5 hover:text-[var(--text-secondary)] transition-all duration-150"
                title="Regenerate answer"
              >
                <RotateCw size={12} />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Referenced Sources */}
      {!isUser && !isNotFound && message.sources && message.sources.length > 0 && (
        <div className="ml-10 mt-1">
          <p className="mb-2 pl-0.5 font-mono text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
            Referenced in
          </p>
          <SourceList sources={message.sources} onSelectSource={onSelectSource} />
        </div>
      )}
    </div>
  );
}
