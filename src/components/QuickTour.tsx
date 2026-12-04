"use client";

import { useEffect, useRef } from "react";
import { getCopy, type Language } from "@/lib/i18n";

interface QuickTourProps {
  language: Language;
  step: number;
  onStep: (step: number) => void;
  onClose: () => void;
}

export default function QuickTour({ language, step, onStep, onClose }: QuickTourProps) {
  const copy = getCopy(language);
  const primary = useRef<HTMLButtonElement>(null);
  const safeStep = Math.max(0, Math.min(2, step));

  useEffect(() => {
    primary.current?.focus();
  }, [safeStep]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const last = safeStep === 2;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-end justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-label={copy.tourKicker}
        aria-live="polite"
        className="tour-card pointer-events-auto w-full max-w-md rounded-[20px] border border-[#39ff88]/50 p-5 text-[#39ff88]"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#b8ffd5]/70">
            {copy.tourKicker} · {safeStep + 1}/3
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 rounded-lg px-2 text-xs uppercase tracking-wider text-[#b8ffd5]/70 hover:text-[#b8ffd5]"
          >
            {copy.skip}
          </button>
        </div>
        <h2 className="mt-3 text-xl font-bold tracking-tight text-[#b8ffd5]">
          {copy.tourTitles[safeStep]}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#b8ffd5]/75">
          {copy.tourBodies[safeStep]}
        </p>
        <div className="mt-5 flex items-center justify-between gap-4">
          <div className="flex gap-2" aria-hidden>
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className={`h-1.5 rounded-full transition-all ${
                  dot === safeStep ? "w-6 bg-[#39ff88]" : "w-1.5 bg-[#39ff88]/30"
                }`}
              />
            ))}
          </div>
          <button
            ref={primary}
            type="button"
            onClick={() => (last ? onClose() : onStep(safeStep + 1))}
            className="min-h-11 rounded-xl bg-[#39ff88] px-5 text-sm font-bold text-[#03120a] shadow-[0_0_18px_rgba(57,255,136,0.25)] hover:bg-[#8affb7]"
          >
            {last ? copy.startTyping : copy.next}
          </button>
        </div>
      </div>
    </div>
  );
}