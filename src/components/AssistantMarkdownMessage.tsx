"use client";

import React from "react";
import Link from "next/link";
import { polishAssistantReplyFormatting } from "@/lib/ragQualityGuard";

export interface AssistantMarkdownMessageProps {
  content: string;
  className?: string;
  tone?: "light" | "dark";
}

/**
 * Validates that a Markdown link target is strictly safe (`https://`, `http://`, or relative `/...`).
 * Rejects `javascript:`, `data:`, `vbscript:`, and protocol-relative `//` URLs.
 */
export function isSafeMarkdownHref(rawHref: string): boolean {
  const href = rawHref.trim();
  if (!href) return false;
  if (href.startsWith("/") && !href.startsWith("//")) return true;
  try {
    const parsed = new URL(href);
    return (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:"
    );
  } catch {
    return false;
  }
}

function renderInlineNodes(text: string, keyPrefix: string, isDark: boolean): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches: [label](href) | `code` | **bold** | *italic* | [1] citation | /internal-path
  const tokenRe =
    /(\[([^\]\n]{1,120})\]\(([^)\s]{1,500})\)|`([^`\n]{1,200})`|\*\*([^*\n]{1,300})\*\*|\*([^*\n]{1,200})\*|\[(\d{1,2})\])/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    const key = `${keyPrefix}_t${tokenIdx++}`;
    if (match[2] !== undefined && match[3] !== undefined) {
      const label = match[2];
      const href = match[3];
      if (isSafeMarkdownHref(href)) {
        if (href.startsWith("/")) {
          nodes.push(
            <Link
              key={key}
              href={href}
              className={`font-semibold underline underline-offset-2 ${
                isDark
                  ? "text-[#F3B06B] decoration-[#F3B06B]/50 hover:text-white"
                  : "text-[#A94D0E] decoration-[#A94D0E]/40 hover:text-[#20252B]"
              }`}
            >
              {label}
            </Link>
          );
        } else if (href.toLowerCase().startsWith("mailto:")) {
          nodes.push(
            <a
              key={key}
              href={href}
              className={`font-semibold underline underline-offset-2 ${
                isDark
                  ? "text-[#F3B06B] decoration-[#F3B06B]/50 hover:text-white"
                  : "text-[#A94D0E] decoration-[#A94D0E]/40 hover:text-[#20252B]"
              }`}
            >
              {label}
            </a>
          );
        } else {
          nodes.push(
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={`font-semibold underline underline-offset-2 ${
                isDark
                  ? "text-[#F3B06B] decoration-[#F3B06B]/50 hover:text-white"
                  : "text-[#A94D0E] decoration-[#A94D0E]/40 hover:text-[#20252B]"
              }`}
            >
              {label}
            </a>
          );
        }
      } else {
        nodes.push(label);
      }
    } else if (match[4] !== undefined) {
      const codeText = match[4];
      if (codeText.startsWith("/") && !codeText.startsWith("//") && /^\/[a-z0-9/_-]+$/i.test(codeText)) {
        nodes.push(
          <Link
            key={key}
            href={codeText}
            className={`inline-block rounded-md px-1.5 py-0.5 font-mono text-[0.9em] font-semibold underline decoration-dotted underline-offset-2 ${
              isDark
                ? "bg-white/15 text-[#F3B06B] hover:bg-white/25"
                : "bg-[#FAF8F4] text-[#A94D0E] border border-[#20252B]/12 hover:bg-[#FDF5EC]"
            }`}
          >
            {codeText}
          </Link>
        );
      } else {
        nodes.push(
          <code
            key={key}
            className={`rounded-md px-1.5 py-0.5 font-mono text-[0.9em] ${
              isDark ? "bg-white/15 text-white" : "bg-[#FAF8F4] text-[#20252B] border border-[#20252B]/10"
            }`}
          >
            {codeText}
          </code>
        );
      }
    } else if (match[5] !== undefined) {
      nodes.push(
        <strong key={key} className="font-bold">
          {match[5]}
        </strong>
      );
    } else if (match[6] !== undefined) {
      nodes.push(
        <em key={key} className="italic">
          {match[6]}
        </em>
      );
    } else if (match[7] !== undefined) {
      nodes.push(
        <span
          key={key}
          className={`mx-0.5 inline-flex items-center rounded px-1 py-0.5 font-mono text-[10px] font-bold align-baseline ${
            isDark
              ? "bg-white/20 text-white"
              : "bg-[#DCE8E6] text-[#1F4E4A]"
          }`}
        >
          [{match[7]}]
        </span>
      );
    }

    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

type BlockNode =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "code"; lang: string; content: string }
  | { type: "table"; headers: string[]; rows: string[][] };

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

/**
 * Parses safe Markdown blocks into a pure AST (zero raw HTML execution).
 */
export function parseSafeMarkdownBlocks(raw: string): BlockNode[] {
  const normalized = (raw || "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const blocks: BlockNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim().slice(0, 24);
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", lang, content: codeLines.join("\n") });
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3;
      blocks.push({ type: "heading", level, text: headingMatch[2].trim() });
      i++;
      continue;
    }

    // Pipe table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim().length > 0) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (coalesce contiguous plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim().length > 0 &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,3}\s+/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !(lines[i].trim().includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", lines: paraLines });
    }
  }

  return blocks;
}

/**
 * Pure-React safe Markdown renderer for AI assistant & Lisek chat replies.
 * Never uses `dangerouslySetInnerHTML` or renders raw HTML tags.
 */
export function AssistantMarkdownMessage({
  content,
  className = "",
  tone = "light",
}: AssistantMarkdownMessageProps) {
  const isDark = tone === "dark";
  const blocks = parseSafeMarkdownBlocks(polishAssistantReplyFormatting(content));

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className={`space-y-2.5 leading-relaxed break-words ${className}`}>
      {blocks.map((block, bIdx) => {
        const bKey = `md_${bIdx}`;
        if (block.type === "heading") {
          const cls =
            block.level === 1
              ? "text-sm font-extrabold tracking-tight"
              : block.level === 2
                ? "text-[13px] font-extrabold tracking-tight"
                : "text-xs font-bold uppercase tracking-wide opacity-90";
          return (
            <p key={bKey} className={cls}>
              {renderInlineNodes(block.text, bKey, isDark)}
            </p>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={bKey} className="list-disc space-y-1 pl-4">
              {block.items.map((item, idx) => (
                <li key={`${bKey}_li_${idx}`}>
                  {renderInlineNodes(item, `${bKey}_li_${idx}`, isDark)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={bKey} className="list-decimal space-y-1 pl-4">
              {block.items.map((item, idx) => (
                <li key={`${bKey}_oli_${idx}`}>
                  {renderInlineNodes(item, `${bKey}_oli_${idx}`, isDark)}
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === "code") {
          return (
            <pre
              key={bKey}
              className={`overflow-x-auto rounded-xl p-3 font-mono text-[11px] leading-relaxed ${
                isDark
                  ? "bg-black/35 text-[#F6F3EE] border border-white/10"
                  : "bg-[#20252B] text-[#F6F3EE]"
              }`}
            >
              <code>{block.content}</code>
            </pre>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={bKey}
              className={`overflow-x-auto rounded-xl border ${
                isDark ? "border-white/15" : "border-[#20252B]/14"
              }`}
            >
              <table className="w-full min-w-[260px] text-left text-[11.5px]">
                <thead className={isDark ? "bg-white/10" : "bg-[#FAF8F4]"}>
                  <tr>
                    {block.headers.map((h, hIdx) => (
                      <th key={`${bKey}_h_${hIdx}`} className="px-2.5 py-1.5 font-bold">
                        {renderInlineNodes(h, `${bKey}_h_${hIdx}`, isDark)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={isDark ? "divide-y divide-white/10" : "divide-y divide-[#20252B]/10"}>
                  {block.rows.map((row, rIdx) => (
                    <tr key={`${bKey}_r_${rIdx}`}>
                      {row.map((cell, cIdx) => (
                        <td key={`${bKey}_r_${rIdx}_c_${cIdx}`} className="px-2.5 py-1.5">
                          {renderInlineNodes(cell, `${bKey}_r_${rIdx}_c_${cIdx}`, isDark)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <p key={bKey} className="whitespace-pre-line">
            {block.lines.map((line, lIdx) => (
              <React.Fragment key={`${bKey}_p_${lIdx}`}>
                {lIdx > 0 && <br />}
                {renderInlineNodes(line, `${bKey}_p_${lIdx}`, isDark)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
