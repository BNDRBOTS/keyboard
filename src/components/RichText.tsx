import type { ReactNode } from "react";

const LINK_PATTERN = /\[([^\]\n]{1,120})\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+)/g;

function safeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Renders plain text plus safe inline citations. No HTML injection surface. */
export default function RichText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let key = 0;

  for (const match of text.matchAll(LINK_PATTERN)) {
    const index = match.index ?? 0;
    if (index > cursor) nodes.push(text.slice(cursor, index));

    const markdownLabel = match[1];
    const markdownUrl = match[2];
    const bareUrl = match[3];
    const rawUrl = markdownUrl ?? bareUrl ?? "";
    const trailing = bareUrl ? rawUrl.match(/[),.;:!?\]]+$/)?.[0] ?? "" : "";
    const cleanUrl = trailing ? rawUrl.slice(0, -trailing.length) : rawUrl;
    const href = safeUrl(cleanUrl);

    if (href) {
      const label = markdownLabel || cleanUrl.replace(/^https?:\/\//, "").slice(0, 80);
      nodes.push(
        <a
          key={`link-${key++}`}
          href={href}
          target="_blank"
          rel="noreferrer nofollow"
          className="underline decoration-[#39ff88]/60 underline-offset-2 hover:text-white"
        >
          {label}
        </a>,
      );
      if (trailing) nodes.push(trailing);
    } else {
      nodes.push(match[0]);
    }
    cursor = index + match[0].length;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return <>{nodes}</>;
}