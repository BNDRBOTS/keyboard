"use client";

import { useEffect, useRef, type FormEvent, type RefObject } from "react";
import type { ChatLine } from "@/lib/chatHistory";
import { getCopy, type Language } from "@/lib/i18n";
import RichText from "./RichText";

export type { ChatLine } from "@/lib/chatHistory";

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
  language?: Language;
  onOpenSettings?: () => void;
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
  language = "en",
  onOpenSettings,
}: TerminalProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const copy = getCopy(language);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, busy]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  const last = lines[lines.length - 1];

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center px-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-3 sm:pt-6">
      <section
        aria-label="AI chat terminal"
        className="crt pointer-events-auto flex h-[46dvh] max-h-[540px] min-h-[190px] w-full min-w-0 max-w-3xl flex-col sm:h-[48dvh]"
        onClick={(event) => {
          const target = event.target as HTMLElement;
          if (!target.closest("button, a, input, select, [role='switch'], [role='radio']")) {
            inputRef.current?.focus();
          }
        }}
      >
        <header className="relative z-10 flex min-w-0 items-center justify-between gap-2 border-b border-[#39ff88]/30 px-3 py-2 text-[10px] uppercase tracking-[0.14em] sm:px-4 sm:text-xs sm:tracking-[0.2em]">
          <span className="min-w-0 truncate">RETROTERM // KEYS-9000</span>
          <span className="flex shrink-0 items-center gap-2 sm:gap-3">
            {caps && <span className="hidden min-[420px]:inline">CAPS</span>}
            {shift && <span className="hidden min-[420px]:inline">SHIFT</span>}
            <span className="flex items-center gap-1.5">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  busy ? "animate-pulse bg-amber-300" : mode === "unknown" ? "bg-amber-300" : "bg-[#39ff88]"
                }`}
              />
              <span className="hidden min-[380px]:inline">
                {busy
                  ? "RX"
                  : mode === "cloud"
                    ? copy.online
                    : mode === "local"
                      ? copy.local
                      : copy.connecting}
              </span>
            </span>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label={copy.settings}
                className="min-h-10 rounded-md border border-[#39ff88]/30 px-2 text-[9px] font-bold tracking-wider hover:bg-[#39ff88]/10 sm:min-h-8 sm:text-[10px]"
              >
                {copy.settings}
              </button>
            )}
          </span>
        </header>

        <div
          ref={scroller}
          role="log"
          aria-live="polite"
          className="relative z-10 min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden px-3 py-3 text-[13px] leading-relaxed sm:px-4 sm:text-base"
        >
          {lines.map((line) => (
            <div
              key={line.id}
              className={`max-w-full whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                line.role === "system" ? "opacity-60" : ""
              } ${line.role === "user" ? "text-[#b8ffd5]" : ""}`}
            >
              {line.role === "user" ? "> " : line.role === "assistant" ? "" : "# "}
              {line.role === "assistant" ? <RichText text={line.content} /> : line.content}
              {busy && line === last && line.role === "assistant" && <span className="cursor" />}
            </div>
          ))}
          {busy && last?.role === "user" && (
            <div>
              <span className="cursor" />
            </div>
          )}
        </div>

        <form
          onSubmit={submit}
          className="relative z-10 flex min-w-0 items-center gap-2 border-t border-[#39ff88]/30 px-3 py-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-2.5"
        >
          <span aria-hidden className="shrink-0 select-none">
            {">"}
          </span>
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => onInput(event.target.value)}
            maxLength={500}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="Type your message"
            placeholder={busy ? copy.receiving : copy.placeholder}
            className="term-input min-w-0 flex-1 bg-transparent text-sm outline-none sm:text-base"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="min-h-9 shrink-0 rounded-lg border border-[#39ff88]/35 px-2.5 text-[10px] font-bold tracking-wider hover:bg-[#39ff88]/10 disabled:cursor-not-allowed disabled:opacity-35 sm:px-3 sm:text-xs"
          >
            {copy.send}
          </button>
        </form>
        <div className="crt-scan pointer-events-none" aria-hidden />
      </section>
    </div>
  );
}