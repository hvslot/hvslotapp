import React from 'react';

interface MarkdownContentProps {
  content: string;
  className?: string;
}

export interface MarkdownHeadingItem {
  level: 2 | 3;
  text: string;
  id: string;
}

export function slugifyMarkdownHeading(raw: string): string {
  const clean = (raw || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'section';
}

export function extractMarkdownHeadings(content: string): MarkdownHeadingItem[] {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const seen = new Map<string, number>();
  const headings: MarkdownHeadingItem[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    let level: 2 | 3 | null = null;
    let text = '';
    if (trimmed.startsWith('### ')) {
      level = 3;
      text = trimmed.slice(4).trim();
    } else if (trimmed.startsWith('## ')) {
      level = 2;
      text = trimmed.slice(3).trim();
    }
    if (!level || !text) continue;
    const base = slugifyMarkdownHeading(text);
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count + 1}`;
    headings.push({
      level,
      text: text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, ''),
      id,
    });
  }

  return headings;
}

/**
 * Safe, zero-HTML-injection Markdown renderer for platform news & SaaS update bodies.
 * Supports headings (##, ###), paragraphs, bullet/numbered lists, blockquotes,
 * bold (**text**), italic (*text*), inline code (`code`), and https/relative links ([label](url)).
 */
function renderInlineTokens(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex =
    /(\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    if (match[2] && match[3]) {
      const href = match[3];
      const isExternal = /^https?:\/\//i.test(href);
      tokens.push(
        <a
          key={`lnk-${keyIdx++}`}
          href={href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className="text-espresso-dark underline decoration-champagne decoration-2 underline-offset-4 hover:text-champagne transition-colors"
        >
          {match[2]}
        </a>
      );
    } else if (match[4]) {
      tokens.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-espresso-dark">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      tokens.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {match[5]}
        </em>
      );
    } else if (match[6]) {
      tokens.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded bg-gold-soft/70 font-mono text-[0.88em] text-espresso-dark"
        >
          {match[6]}
        </code>
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({ content, className = '' }) => {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  const seenHeadingIds = new Map<string, number>();
  const nextHeadingId = (rawText: string): string => {
    const base = slugifyMarkdownHeading(rawText);
    const count = seenHeadingIds.get(base) || 0;
    seenHeadingIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Headings
    if (trimmed.startsWith('### ')) {
      const headingText = trimmed.slice(4).trim();
      const headingId = nextHeadingId(headingText);
      blocks.push(
        <h3
          key={`h3-${blockKey++}`}
          id={headingId}
          className="scroll-mt-24 text-lg sm:text-xl font-bold text-espresso-dark tracking-tight pt-3"
        >
          {renderInlineTokens(headingText)}
        </h3>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      const headingText = trimmed.slice(3).trim();
      const headingId = nextHeadingId(headingText);
      blocks.push(
        <h2
          key={`h2-${blockKey++}`}
          id={headingId}
          className="scroll-mt-24 text-xl sm:text-2xl font-bold text-espresso-dark tracking-tight pt-4"
        >
          {renderInlineTokens(headingText)}
        </h2>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      blocks.push(
        <h2
          key={`h1-${blockKey++}`}
          className="text-2xl sm:text-3xl font-bold text-espresso-dark tracking-tight pt-4"
        >
          {renderInlineTokens(trimmed.slice(2))}
        </h2>
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`q-${blockKey++}`}
          className="bg-gold-soft/50 border border-champagne/30 rounded-xl px-5 py-4 text-sm sm:text-base text-espresso-dark italic leading-relaxed"
        >
          {renderInlineTokens(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${blockKey++}`}
          className="list-disc pl-6 space-y-2 text-base text-espresso/85 leading-relaxed"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineTokens(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${blockKey++}`}
          className="list-decimal pl-6 space-y-2 text-base text-espresso/85 leading-relaxed"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineTokens(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph (merge consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3}\s+|>\s+|[-*•]\s+|\d+\.\s+)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${blockKey++}`} className="text-base text-espresso/85 leading-relaxed">
        {renderInlineTokens(paraLines.join(' '))}
      </p>
    );
  }

  return <div className={`space-y-4 ${className}`}>{blocks}</div>;
};
