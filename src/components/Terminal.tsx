"use client";

import { useEffect, useRef, type FormEvent, type RefObject } from "react";

export interface ChatLine {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
}

interface TerminalProps {
  lines: ChatLine[];
  input: string;
  onInput: (v: string) => void;
  onSubmit: () => void;
  busy: boolean;
  mode: "cloud" | "local" | "unknown";
  caps: boolean;
  shift: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
}

export default function Terminal({
  lines,
  input,
  onInput,
  onSubmit,
  busy,
  mode,
  caps,
  shift,
  inputRef,
}: TerminalProps) {
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, busy]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  const last = lines[lines.length - 1];

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center px-3 pt-3 sm:pt-6">
      <section
        aria-label="AI chat terminal"
        className="crt pointer-events-auto flex h-[44dvh] w-full max-w-3xl flex-col sm:h-[48dvh]"
        onClick={() => inputRef.current?.focus()}
      >
        <header className="relative z-10 flex items-center justify-between border-b border-[#39ff88]/30 px-4 py-2 text-[11px] uppercase tracking-[0.2em] sm:text-xs">
          <span>RETROTERM // KEYS-9000</span>
          <span className="flex items-center gap-3">
            {caps && <span>CAPS</span>}
            {shift && <span>SHIFT</span>}
            <span className="flex items-center gap-1.5">
              <span className={`inline-block h-2 w-2 rounded-full ${busy ? "animate-pulse bg-amber-300" : "bg-[#39ff88]"}`} />
              {busy ? "RX" : mode === "cloud" ? "ONLINE" : mode === "local" ? "LOCAL" : "..."}
            </span>
          </span>
        </header>

        <div
          ref={scroller}
          role="log"
          aria-live="polite"
          className="relative z-10 flex-1 space-y-2 overflow-y-auto px-4 py-3 text-sm leading-relaxed sm:text-base"
        >
          {lines.map((l) => (
            <p
              key={l.id}
              className={`whitespace-pre-wrap break-words ${l.role === "system" ? "opacity-60" : ""} ${
                l.role === "user" ? "text-[#b8ffd5]" : ""
              }`}
            >
              {l.role === "user" ? "> " : l.role === "assistant" ? "" : "# "}
              {l.content}
              {busy && l === last && l.role === "assistant" && <span className="cursor" />}
            </p>
          ))}
          {busy && last?.role === "user" && (
            <p>
              <span className="cursor" />
            </p>
          )}
        </div>

        <form onSubmit={submit} className="relative z-10 flex items-center gap-2 border-t border-[#39ff88]/30 px-4 py-2.5">
          <span aria-hidden className="select-none">
            {">"}
          </span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => onInput(e.target.value)}
            maxLength={500}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="Type your message"
            placeholder={busy ? "receiving..." : "type here or click the keys below"}
            className="term-input min-w-0 flex-1 bg-transparent text-sm outline-none sm:text-base"
          />
        </form>
        <div className="crt-scan pointer-events-none" aria-hidden />
      </section>
    </div>
  );
}
