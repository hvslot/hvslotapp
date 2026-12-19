import React from 'react';

interface MarkdownArticleProps {
  markdown: string;
}

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches [label](https://...), **bold**, *italic*, `code`
  const tokenRegex =
    /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[2] && match[3]) {
      nodes.push(
        <a
          key={`lnk-${keyCounter++}`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#4A3525] underline decoration-[#C89D44] decoration-2 underline-offset-4 hover:text-[#9A7222] transition-colors"
        >
          {match[2]}
        </a>
      );
    } else if (match[4]) {
      nodes.push(
        <strong key={`b-${keyCounter++}`} className="font-semibold text-[#2E1F14]">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      nodes.push(
        <em key={`i-${keyCounter++}`} className="italic">
          {match[5]}
        </em>
      );
    } else if (match[6]) {
      nodes.push(
        <code
          key={`c-${keyCounter++}`}
          className="px-1.5 py-0.5 rounded bg-[#F3EFE8] text-[#4A3525] text-[0.9em] font-mono"
        >
          {match[6]}
        </code>
      );
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export const MarkdownArticle: React.FC<MarkdownArticleProps> = ({ markdown }) => {
  const lines = (markdown || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(line)) {
      blocks.push(<hr key={`hr-${i}`} className="my-8 border-[#E7E0D3]" />);
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2].trim();
      if (level <= 2) {
        blocks.push(
          <h2
            key={`h2-${i}`}
            className="mt-10 mb-4 font-serif text-2xl sm:text-[1.65rem] font-semibold tracking-tight text-[#2E1F14] leading-snug"
          >
            {renderInline(content)}
          </h2>
        );
      } else if (level === 3) {
        blocks.push(
          <h3
            key={`h3-${i}`}
            className="mt-8 mb-3 font-serif text-xl font-semibold text-[#4A3525] leading-snug"
          >
            {renderInline(content)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`h4-${i}`}
            className="mt-6 mb-2 text-base font-semibold uppercase tracking-wide text-[#4A3525]"
          >
            {renderInline(content)}
          </h4>
        );
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (line.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-6 border-l-2 border-[#C89D44] pl-5 py-1 text-[#4A3525]/90 italic font-serif text-lg leading-relaxed bg-[#FAF8F5] rounded-r-lg pr-4"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-5 space-y-2.5 pl-5 list-disc marker:text-[#C89D44]">
          {items.map((item, idx) => (
            <li key={idx} className="text-[#3C332C] leading-7">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-5 space-y-2.5 pl-5 list-decimal marker:text-[#C89D44] marker:font-semibold"
        >
          {items.map((item, idx) => (
            <li key={idx} className="text-[#3C332C] leading-7">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect consecutive non-empty plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|>\s?|[-*+]\s+|\d+\.\s+|[-*_]{3,}$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="my-4 text-[16.5px] leading-[1.8] text-[#3C332C]">
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return <div className="verdict-article">{blocks}</div>;
};
