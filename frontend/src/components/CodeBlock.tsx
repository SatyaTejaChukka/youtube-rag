import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

interface Props {
  code: string;
  language?: string;
}

// Token types for regex-based syntax highlighting
type TokenType = 'keyword' | 'builtin' | 'string' | 'comment' | 'number' | 'function' | 'text';

interface Token {
  type: TokenType;
  text: string;
}

const KEYWORDS = new Set([
  'def', 'class', 'function', 'const', 'let', 'var', 'return', 'if', 'else', 'elif',
  'for', 'while', 'import', 'from', 'export', 'default', 'as', 'async', 'await',
  'try', 'except', 'catch', 'finally', 'with', 'in', 'is', 'not', 'and', 'or',
  'lambda', 'yield', 'raise', 'throw', 'new', 'typeof', 'instanceof', 'void',
  'public', 'private', 'protected', 'interface', 'type', 'enum', 'implements',
  'extends', 'true', 'false', 'null', 'undefined', 'None', 'True', 'False',
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'UPDATE', 'DELETE', 'JOIN', 'GROUP', 'BY',
  'RUN', 'COPY', 'WORKDIR', 'CMD', 'ENTRYPOINT', 'ENV', 'EXPOSE', 'ARG', 'FROM',
]);

const BUILTINS = new Set([
  'print', 'console', 'log', 'len', 'range', 'enumerate', 'zip', 'map', 'filter',
  'str', 'int', 'float', 'bool', 'list', 'dict', 'set', 'tuple', 'open', 'super',
  'Array', 'String', 'Number', 'Boolean', 'Object', 'Promise', 'Set', 'Map',
  'React', 'useState', 'useEffect', 'useRef', 'useMemo', 'useCallback',
]);

function tokenizeLine(line: string, language: string): Token[] {
  const lang = (language || '').toLowerCase();
  const tokens: Token[] = [];
  let remaining = line;

  while (remaining.length > 0) {
    // 1. Comments
    if (lang === 'python' || lang === 'bash' || lang === 'sh' || lang === 'dockerfile' || lang === 'yaml' || lang === 'yml') {
      const match = remaining.match(/^#.*/);
      if (match) {
        tokens.push({ type: 'comment', text: match[0] });
        break;
      }
    } else {
      const matchSlash = remaining.match(/^\/\/.*/);
      if (matchSlash) {
        tokens.push({ type: 'comment', text: matchSlash[0] });
        break;
      }
      const matchHash = remaining.match(/^#.*/);
      if (matchHash && (lang === '' || lang === 'code')) {
        tokens.push({ type: 'comment', text: matchHash[0] });
        break;
      }
    }

    // 2. Strings (single, double, backtick)
    const matchString = remaining.match(/^("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/);
    if (matchString) {
      tokens.push({ type: 'string', text: matchString[0] });
      remaining = remaining.slice(matchString[0].length);
      continue;
    }

    // 3. Numbers
    const matchNumber = remaining.match(/^\b\d+(\.\d+)?\b/);
    if (matchNumber) {
      tokens.push({ type: 'number', text: matchNumber[0] });
      remaining = remaining.slice(matchNumber[0].length);
      continue;
    }

    // 4. Identifiers (keywords, builtins, functions, identifiers)
    const matchWord = remaining.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
    if (matchWord) {
      const word = matchWord[0];
      const afterWord = remaining.slice(word.length);
      
      if (KEYWORDS.has(word) || KEYWORDS.has(word.toUpperCase())) {
        tokens.push({ type: 'keyword', text: word });
      } else if (BUILTINS.has(word)) {
        tokens.push({ type: 'builtin', text: word });
      } else if (afterWord.match(/^\s*\(/)) {
        tokens.push({ type: 'function', text: word });
      } else {
        tokens.push({ type: 'text', text: word });
      }
      
      remaining = remaining.slice(word.length);
      continue;
    }

    // 5. Any whitespace or punctuation
    const matchOther = remaining.match(/^(\s+|[^\s\w"'\`#]+)/);
    if (matchOther) {
      tokens.push({ type: 'text', text: matchOther[0] });
      remaining = remaining.slice(matchOther[0].length);
      continue;
    }

    // Fallback single character
    tokens.push({ type: 'text', text: remaining[0] });
    remaining = remaining.slice(1);
  }

  return tokens;
}

function renderToken(token: Token, key: string | number) {
  switch (token.type) {
    case 'comment':
      return <span key={key} className="text-slate-500 italic">{token.text}</span>;
    case 'string':
      return <span key={key} className="text-emerald-300">{token.text}</span>;
    case 'keyword':
      return <span key={key} className="text-purple-400 font-medium">{token.text}</span>;
    case 'builtin':
      return <span key={key} className="text-cyan-400">{token.text}</span>;
    case 'function':
      return <span key={key} className="text-blue-300">{token.text}</span>;
    case 'number':
      return <span key={key} className="text-amber-300">{token.text}</span>;
    default:
      return <span key={key} className="text-indigo-100">{token.text}</span>;
  }
}

export default function CodeBlock({ code, language = 'code' }: Props) {
  const [copied, setCopied] = useState(false);

  const cleanCode = code.replace(/\n$/, '');
  const lines = cleanCode.split('\n');
  const displayLang = (language || 'code').toLowerCase().trim();

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(cleanCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const el = document.createElement('textarea');
      el.value = cleanCode;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/10 bg-[#090A10] shadow-lg">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-white/8 bg-white/[0.03] px-3.5 py-1.5 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Terminal size={12} className="text-indigo-400" />
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {displayLang}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`group flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-all duration-150 ${
            copied
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent'
          }`}
          title="Copy code to clipboard"
        >
          {copied ? (
            <>
              <Check size={12} className="text-emerald-400 animate-in zoom-in-50 duration-150" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy size={12} className="text-slate-400 group-hover:text-slate-200 transition-colors" />
              <span>Copy Code</span>
            </>
          )}
        </button>
      </div>

      {/* Code contents */}
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-indigo-100">
        <code>
          {lines.map((line, lineIdx) => {
            const tokens = tokenizeLine(line, displayLang);
            return (
              <div key={lineIdx} className="table-row">
                <span className="table-cell whitespace-pre">
                  {tokens.map((token, tokenIdx) => renderToken(token, `${lineIdx}-${tokenIdx}`))}
                </span>
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
