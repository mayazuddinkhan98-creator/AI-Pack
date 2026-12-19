import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  thought?: string;
  isStreaming?: boolean;
}

function splitThinkingTags(raw: string): { thought: string; body: string; isThinkingOpen: boolean } {
  const openIdx = raw.indexOf('<think>');
  if (openIdx === -1) {
    return { thought: '', body: raw, isThinkingOpen: false };
  }
  const closeIdx = raw.indexOf('</think>', openIdx + 7);
  if (closeIdx === -1) {
    return {
      thought: raw.slice(openIdx + 7),
      body: raw.slice(0, openIdx).trim(),
      isThinkingOpen: true,
    };
  }
  const extracted = raw.slice(openIdx + 7, closeIdx).trim();
  const rest = (raw.slice(0, openIdx) + raw.slice(closeIdx + 8)).trim();
  return { thought: extracted, body: rest, isThinkingOpen: false };
}

function sanitizeHref(url: string): string | null {
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:')
  ) {
    return trimmed;
  }
  return null;
}

// Lightweight safe React-element syntax coloring for code blocks (no innerHTML)
const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'import', 'export', 'from', 'default',
  'class', 'extends', 'interface', 'type', 'enum', 'async', 'await', 'try', 'catch',
  'finally', 'throw', 'new', 'if', 'else', 'for', 'while', 'switch', 'case', 'break',
  'continue', 'true', 'false', 'null', 'undefined', 'def', 'lambda', 'yield', 'with',
  'as', 'pass', 'none', 'True', 'False', 'None', 'SELECT', 'FROM', 'WHERE', 'JOIN',
  'LEFT', 'RIGHT', 'INNER', 'GROUP', 'BY', 'ORDER', 'LIMIT', 'INSERT', 'UPDATE',
  'DELETE', 'CREATE', 'TABLE', 'ALTER', 'DROP', 'OVER', 'PARTITION', 'AND', 'OR', 'AS',
  'public', 'private', 'readonly', 'static', 'void', 'string', 'number', 'boolean',
]);

function highlightCodeLine(line: string, lang: string, lineIndex: number): React.ReactNode {
  const isCommentLine =
    line.trimStart().startsWith('//') ||
    ((lang === 'python' || lang === 'py' || lang === 'bash' || lang === 'sh' || lang === 'yaml') &&
      line.trimStart().startsWith('#')) ||
    (lang === 'sql' && line.trimStart().startsWith('--'));

  if (isCommentLine) {
    return (
      <span key={lineIndex} className="text-slate-400 dark:text-slate-500 italic">
        {line}
      </span>
    );
  }

  const tokens = line.split(/(\s+|"[^"]*"|'[^']*'|`[^`]*`|[(){}[\].,;:+\-*/=<>!]+)/);
  return (
    <React.Fragment key={lineIndex}>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (
          (tok.startsWith('"') && tok.endsWith('"')) ||
          (tok.startsWith("'") && tok.endsWith("'")) ||
          (tok.startsWith('`') && tok.endsWith('`'))
        ) {
          return (
            <span key={i} className="text-emerald-700 dark:text-emerald-300">
              {tok}
            </span>
          );
        }
        if (/^\d+(\.\d+)?$/.test(tok)) {
          return (
            <span key={i} className="text-amber-700 dark:text-amber-300">
              {tok}
            </span>
          );
        }
        if (KEYWORDS.has(tok)) {
          return (
            <span key={i} className="text-teal-700 dark:text-teal-300 font-medium">
              {tok}
            </span>
          );
        }
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      })}
    </React.Fragment>
  );
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const lines = code.replace(/\n$/, '').split('\n');
  const normLang = language.trim().toLowerCase();

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-slate-200 dark:border-[#30363D] bg-[#F8FAFC] dark:bg-[#161B22]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-[#21262D] bg-slate-100/70 dark:bg-[#1C2128]">
        <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
          {normLang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed font-mono text-slate-800 dark:text-slate-200">
        <code>
          {lines.map((line, i) => (
            <React.Fragment key={i}>
              {highlightCodeLine(line, normLang, i)}
              {i < lines.length - 1 ? '\n' : ''}
            </React.Fragment>
          ))}
        </code>
      </pre>
    </div>
  );
}

function renderInline(text: string, keyPrefix = 'in'): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches code, bold, italic, strikethrough, and markdown links
  const pattern =
    /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\[[^\]]+\]\([^)]+\)|\*[^*\s][^*]*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-slate-100 dark:bg-[#21262D] font-mono text-[0.87em] text-slate-800 dark:text-slate-100"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900 dark:text-white">
          {renderInline(token.slice(2, -2), key)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={key} className="line-through text-slate-500">
          {renderInline(token.slice(2, -2), key)}
        </del>
      );
    } else if (token.startsWith('[') && token.includes('](') && token.endsWith(')')) {
      const sep = token.indexOf('](');
      const label = token.slice(1, sep);
      const rawUrl = token.slice(sep + 2, -1);
      const safeUrl = sanitizeHref(rawUrl);
      if (safeUrl) {
        nodes.push(
          <a
            key={key}
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-teal-700 dark:text-teal-400 underline underline-offset-2 hover:text-teal-800 dark:hover:text-teal-300"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(label);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {renderInline(token.slice(1, -1), key)}
        </em>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function parseTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(line.trim());
}

function renderBlocks(markdown: string): React.ReactNode[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Empty line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^```([\w.+#-]*)/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(<CodeBlock key={`code-${i}`} language={lang} code={codeLines.join('\n')} />);
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const classes =
        level === 1
          ? 'text-xl font-semibold text-slate-900 dark:text-white mt-5 mb-2 first:mt-0 font-display tracking-tight'
          : level === 2
            ? 'text-lg font-semibold text-slate-900 dark:text-white mt-4 mb-2 first:mt-0 font-display tracking-tight'
            : level === 3
              ? 'text-base font-semibold text-slate-900 dark:text-white mt-3.5 mb-1.5 first:mt-0'
              : 'text-sm font-semibold text-slate-900 dark:text-white mt-3 mb-1 first:mt-0';
      const Tag = level === 1 ? 'h1' : level === 2 ? 'h2' : level === 3 ? 'h3' : 'h4';
      blocks.push(
        <Tag key={`h-${i}`} className={classes}>
          {renderInline(text, `h-${i}`)}
        </Tag>
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      blocks.push(
        <hr key={`hr-${i}`} className="my-4 border-slate-200 dark:border-[#21262D]" />
      );
      i++;
      continue;
    }

    // Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableCells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-[#30363D]"
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 dark:bg-[#161B22] border-b border-slate-200 dark:border-[#30363D]">
              <tr>
                {headers.map((h, hi) => (
                  <th
                    key={hi}
                    className="px-3.5 py-2 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
                  >
                    {renderInline(h, `th-${i}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#21262D]">
              {rows.map((row, ri) => (
                <tr key={ri} className="hover:bg-slate-50/70 dark:hover:bg-[#161B22]/60">
                  {headers.map((_, ci) => (
                    <td
                      key={ci}
                      className="px-3.5 py-2 text-slate-700 dark:text-slate-300 align-top tabular"
                    >
                      {renderInline(row[ci] || '', `td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote (subtle full hairline box instead of thick left bar)
    if (line.trimStart().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-3 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-[#30363D] bg-slate-50/70 dark:bg-[#161B22]/60 text-slate-700 dark:text-slate-300 text-sm leading-relaxed"
        >
          {renderBlocks(quoteLines.join('\n'))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2.5 pl-5 space-y-1.5 list-disc text-slate-800 dark:text-slate-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-2.5 pl-5 space-y-1.5 list-decimal text-slate-800 dark:text-slate-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (gather consecutive non-block lines)
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !lines[i].trimStart().startsWith('>') &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i].trim()) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      pLines.push(lines[i]);
      i++;
    }

    blocks.push(
      <p key={`p-${i}`} className="my-2.5 first:mt-0 last:mb-0 leading-[1.68] text-slate-800 dark:text-[#E6EDF3]">
        {pLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {renderInline(pl, `p-${i}-${idx}`)}
            {idx < pLines.length - 1 ? <br /> : null}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return blocks;
}

export function MarkdownRenderer({ content, thought, isStreaming }: MarkdownRendererProps) {
  const [thoughtExpanded, setThoughtExpanded] = useState(false);

  const { mergedThought, cleanBody, isThinkingOpen } = useMemo(() => {
    const parsed = splitThinkingTags(content || '');
    const combined = [thought?.trim(), parsed.thought.trim()].filter(Boolean).join('\n\n');
    return {
      mergedThought: combined,
      cleanBody: parsed.body,
      isThinkingOpen: parsed.isThinkingOpen,
    };
  }, [content, thought]);

  const rendered = useMemo(() => renderBlocks(cleanBody), [cleanBody]);

  return (
    <div className="text-[15px] max-w-none break-words">
      {mergedThought && (
        <div className="mb-3 rounded-lg border border-slate-200 dark:border-[#30363D] bg-slate-50/70 dark:bg-[#161B22]/70 overflow-hidden">
          <button
            type="button"
            onClick={() => setThoughtExpanded((v) => !v)}
            className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {thoughtExpanded || isThinkingOpen ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{isThinkingOpen && isStreaming ? 'Thinking…' : 'Reasoning trace'}</span>
          </button>
          {(thoughtExpanded || isThinkingOpen) && (
            <div className="px-3 pb-3 pt-1 border-t border-slate-200/80 dark:border-[#21262D] text-xs font-mono leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap max-h-64 overflow-y-auto">
              {mergedThought}
            </div>
          )}
        </div>
      )}

      {rendered}

      {isStreaming && !isThinkingOpen && (
        <span className="streaming-caret bg-teal-600 dark:bg-teal-400" aria-hidden="true" />
      )}
    </div>
  );
}
