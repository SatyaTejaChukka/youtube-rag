import React from 'react';
import CodeBlock from './CodeBlock';

interface MarkdownProps {
  content: string;
}

export default function Markdown({ content }: MarkdownProps) {
  if (!content) return null;

  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  
  let currentBlock: { type: 'paragraph' | 'bullet' | 'ordered' | 'code'; lines: string[]; lang?: string } | null = null;

  const flushBlock = (key: string | number) => {
    if (!currentBlock) return;

    if (currentBlock.type === 'code') {
      elements.push(
        <CodeBlock
          key={key}
          language={currentBlock.lang}
          code={currentBlock.lines.join('\n')}
        />
      );
    } else if (currentBlock.type === 'bullet') {
      elements.push(
        <ul key={key} className="list-disc pl-5 my-2.5 space-y-1.5 text-sm">
          {currentBlock.lines.map((line, idx) => (
            <li key={idx} className="leading-relaxed text-[var(--text-primary)]">
              {parseInlineMarkdown(line)}
            </li>
          ))}
        </ul>
      );
    } else if (currentBlock.type === 'ordered') {
      elements.push(
        <ol key={key} className="list-decimal pl-5 my-2.5 space-y-1.5 text-sm">
          {currentBlock.lines.map((line, idx) => (
            <li key={idx} className="leading-relaxed text-[var(--text-primary)]">
              {parseInlineMarkdown(line)}
            </li>
          ))}
        </ol>
      );
    } else {
      // paragraph
      elements.push(
        <p key={key} className="leading-relaxed text-[var(--text-primary)] mb-3 last:mb-0">
          {currentBlock.lines.map((line, idx) => (
            <React.Fragment key={idx}>
              {parseInlineMarkdown(line)}
              {idx < currentBlock!.lines.length - 1 && <br />}
            </React.Fragment>
          ))}
        </p>
      );
    }

    currentBlock = null;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Code block check
    if (trimmed.startsWith('```')) {
      if (currentBlock && currentBlock.type === 'code') {
        // close the code block
        flushBlock(`block-${i}`);
      } else {
        // open a new code block
        flushBlock(`block-${i}`);
        const lang = trimmed.slice(3).trim();
        currentBlock = { type: 'code', lines: [], lang };
      }
      i++;
      continue;
    }

    if (currentBlock && currentBlock.type === 'code') {
      currentBlock.lines.push(line);
      i++;
      continue;
    }

    // Bullet point list check
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      const cleanLine = trimmed.replace(/^[-*•]\s+/, '');
      if (currentBlock && currentBlock.type === 'bullet') {
        currentBlock.lines.push(cleanLine);
      } else {
        flushBlock(`block-${i}`);
        currentBlock = { type: 'bullet', lines: [cleanLine] };
      }
      i++;
      continue;
    }

    // Numbered list check
    const matchNumbered = trimmed.match(/^(\d+)\.\s+(.*)/);
    if (matchNumbered) {
      const cleanLine = matchNumbered[2];
      if (currentBlock && currentBlock.type === 'ordered') {
        currentBlock.lines.push(cleanLine);
      } else {
        flushBlock(`block-${i}`);
        currentBlock = { type: 'ordered', lines: [cleanLine] };
      }
      i++;
      continue;
    }

    // Empty line check
    if (trimmed === '') {
      flushBlock(`block-${i}`);
      i++;
      continue;
    }

    // Regular text line
    if (currentBlock && currentBlock.type === 'paragraph') {
      currentBlock.lines.push(line);
    } else {
      flushBlock(`block-${i}`);
      currentBlock = { type: 'paragraph', lines: [line] };
    }
    i++;
  }

  flushBlock('block-final');
  return <div className="space-y-2">{elements}</div>;
}

function parseInlineMarkdown(text: string): React.ReactNode[] {
  // Regex to match **bold** and `code`
  const regex = /(\*\*.*?\*\*|`.*?`)/g;
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-white/95">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="bg-white/10 text-indigo-300 px-1 py-0.5 rounded font-mono text-xs">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}
