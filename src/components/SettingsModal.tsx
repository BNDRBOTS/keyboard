"use client";

import { useEffect, useRef } from "react";
import { getCopy, LANGUAGES, type Language } from "@/lib/i18n";
import type { MemoryMode, Settings } from "@/lib/settings";

interface SettingsModalProps {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onClear: () => void;
  onClose: () => void;
  onReplayTour: () => void;
}

function Switch({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${
        checked ? "border-[#39ff88] bg-[#39ff88]/25" : "border-[#39ff88]/30 bg-black/50"
      }`}
    >
      <span
        className={`absolute top-1 h-5 w-5 rounded-full bg-[#39ff88] shadow-[0_0_10px_rgba(57,255,136,0.65)] transition-transform ${
          checked ? "translate-x-5" : "translate-x-1"
        }`}
      />
    </button>
  );
}

export default function SettingsModal({
  settings,
  onChange,
  onClear,
  onClose,
  onReplayTour,
}: SettingsModalProps) {
  const copy = getCopy(settings.language);
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const focusable = Array.from(
        panel.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), select, input, [href], [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [onClose]);

  const memoryOptions: Array<{
    id: MemoryMode;
    label: string;
    hint: string;
  }> = [
    { id: "device", label: copy.memoryDevice, hint: copy.memoryDeviceHint },
    { id: "session", label: copy.memorySession, hint: copy.memorySessionHint },
    { id: "off", label: copy.memoryOff, hint: copy.memoryOffHint },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="settings-panel flex h-[100dvh] max-h-[100dvh] w-full min-w-0 max-w-lg flex-col overflow-hidden border border-[#39ff88]/45 text-[#39ff88] sm:h-auto sm:max-h-[92dvh] sm:rounded-[22px]"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[#39ff88]/25 px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="min-w-0">
            <h2 id="settings-title" className="text-base font-bold uppercase tracking-[0.16em]">
              {copy.settingsTitle}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#b8ffd5]/70">{copy.settingsIntro}</p>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#39ff88]/30 text-xl leading-none hover:bg-[#39ff88]/10"
          >
            ×
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <section aria-labelledby="language-label">
            <label id="language-label" htmlFor="language-select" className="text-sm font-bold">
              {copy.language}
            </label>
            <p className="mt-1 text-xs leading-relaxed text-[#b8ffd5]/65">{copy.languageHint}</p>
            <select
              id="language-select"
              value={settings.language}
              onChange={(event) => onChange({ language: event.target.value as Language })}
              className="mt-3 min-h-11 w-full rounded-lg border border-[#39ff88]/35 bg-[#03120a] px-3 text-sm text-[#b8ffd5] outline-none focus:border-[#39ff88]"
            >
              {LANGUAGES.map((language) => (
                <option key={language.id} value={language.id}>
                  {language.label}
                </option>
              ))}
            </select>
          </section>

          <section role="radiogroup" aria-labelledby="memory-label">
            <h3 id="memory-label" className="text-sm font-bold">
              {copy.memory}
            </h3>
            <div className="mt-3 space-y-2">
              {memoryOptions.map((option) => {
                const selected = settings.memory === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChange({ memory: option.id })}
                    className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition-colors ${
                      selected
                        ? "border-[#39ff88] bg-[#39ff88]/10"
                        : "border-[#39ff88]/20 bg-black/25 hover:border-[#39ff88]/50"
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`mt-1 h-3 w-3 shrink-0 rounded-full border ${
                        selected ? "border-[#39ff88] bg-[#39ff88] shadow-[0_0_8px_#39ff88]" : "border-[#39ff88]/50"
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{option.label}</span>
                      <span className="mt-1 block text-xs leading-relaxed text-[#b8ffd5]/65">
                        {option.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-bold">{copy.context}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#b8ffd5]/65">{copy.contextHint}</p>
              </div>
              <Switch
                checked={settings.context}
                label={copy.context}
                onClick={() => onChange({ context: !settings.context })}
              />
            </div>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-bold">{copy.liveWeb}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#b8ffd5]/65">{copy.liveWebHint}</p>
              </div>
              <Switch
                checked={settings.liveWeb}
                label={copy.liveWeb}
                onClick={() => onChange({ liveWeb: !settings.liveWeb })}
              />
            </div>
          </section>

          <section className="space-y-3 border-t border-[#39ff88]/20 pt-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-bold">{copy.clearChat}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#b8ffd5]/65">{copy.clearChatHint}</p>
              </div>
              <button
                type="button"
                onClick={onClear}
                className="min-h-10 shrink-0 rounded-lg border border-[#39ff88]/35 px-3 text-xs font-bold uppercase tracking-wider hover:bg-[#39ff88]/10"
              >
                {copy.clearButton}
              </button>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-bold">{copy.quickTour}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#b8ffd5]/65">{copy.quickTourHint}</p>
              </div>
              <button
                type="button"
                onClick={onReplayTour}
                className="min-h-10 shrink-0 rounded-lg border border-[#39ff88]/35 px-3 text-xs font-bold uppercase tracking-wider hover:bg-[#39ff88]/10"
              >
                {copy.replay}
              </button>
            </div>
          </section>

          <p className="rounded-xl border border-[#39ff88]/20 bg-black/25 px-3 py-3 text-xs leading-relaxed text-[#b8ffd5]/70">
            {copy.privacyNote}
          </p>
        </div>

        <footer className="border-t border-[#39ff88]/25 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full rounded-xl bg-[#39ff88] px-4 text-sm font-bold uppercase tracking-[0.14em] text-[#03120a] shadow-[0_0_18px_rgba(57,255,136,0.25)] hover:bg-[#8affb7]"
          >
            {copy.done}
          </button>
        </footer>
      </div>
    </div>
  );
}