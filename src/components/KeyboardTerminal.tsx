"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Terminal, { type ChatLine } from "./Terminal";
import SettingsModal from "./SettingsModal";
import QuickTour from "./QuickTour";
import type { KeyDef } from "@/lib/keyboardLayout";
import { getCopy, type Language } from "@/lib/i18n";
import { localReply } from "@/lib/localAi";
import {
  getSettingsServerSnapshot,
  getSettingsSnapshot,
  subscribeSettings,
  updateSettings,
  type Settings,
} from "@/lib/settings";
import {
  clearHistory,
  getHistoryServerSnapshot,
  getHistorySnapshot,
  replaceHistory,
  setHistoryMemoryMode,
  subscribeHistory,
} from "@/lib/chatHistory";

const KeyboardScene = dynamic(() => import("./KeyboardScene"), { ssr: false });

const TOUR_STORAGE_KEY = "retroterm-tour-v1";

let counter = 0;
const uid = (prefix: string) => `${prefix}-${Date.now()}-${counter++}`;

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

// WebGL support is a client-only capability. useSyncExternalStore gives the
// server a stable null snapshot and the browser its real value after hydration.
let webglCache: boolean | undefined;
function subscribeNoop() {
  return () => {};
}
function getWebglSnapshot(): boolean | null {
  if (webglCache === undefined) webglCache = hasWebGL();
  return webglCache;
}
function getWebglServerSnapshot(): boolean | null {
  return null;
}

export default function KeyboardTerminal() {
  const history = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getHistoryServerSnapshot,
  );
  const settings = useSyncExternalStore(
    subscribeSettings,
    getSettingsSnapshot,
    getSettingsServerSnapshot,
  );
  const copy = getCopy(settings.language);
  const lines = useMemo(
    () => [
      { id: "boot-1", role: "system" as const, content: copy.bootBios },
      { id: "boot-2", role: "system" as const, content: copy.bootReady },
      ...history,
    ],
    [copy.bootBios, copy.bootReady, history],
  );

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"cloud" | "local" | "unknown">("unknown");
  const [caps, setCaps] = useState(false);
  const [shift, setShift] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const webgl = useSyncExternalStore(
    subscribeNoop,
    getWebglSnapshot,
    getWebglServerSnapshot,
  );

  const pressedRef = useRef<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const inputValRef = useRef("");

  useEffect(() => {
    inputValRef.current = input;
  }, [input]);

  // Keep the document language and browser storage behavior aligned with the
  // visible settings, including changes made in another tab.
  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  useEffect(() => {
    setHistoryMemoryMode(settings.memory);
  }, [settings.memory]);

  // First visit gets the short tour. It is a preference flag, not chat data.
  useEffect(() => {
    let firstVisit = true;
    try {
      firstVisit = !window.localStorage.getItem(TOUR_STORAGE_KEY);
    } catch {
      firstVisit = true;
    }
    if (!firstVisit) return;
    const timer = window.setTimeout(() => setTourOpen(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Boot: ask the server which AI mode is configured. No conversation data is
  // sent or stored; history lives only in this browser's localStorage.
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/chat", { signal: ctrl.signal })
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error(String(response.status))),
      )
      .then((data: { mode?: "cloud" | "local" }) => {
        if (data.mode === "cloud" || data.mode === "local") setMode(data.mode);
      })
      .catch((error) => {
        // The local persona can still answer, including from the offline PWA.
        if (error?.name !== "AbortError") setMode("local");
      });
    return () => ctrl.abort();
  }, []);

  // Physical keyboard -> light up 3D keys.
  useEffect(() => {
    const pressed = pressedRef.current;
    const down = (event: KeyboardEvent) => {
      pressed.add(event.code);
      if (event.code === "CapsLock") setCaps(event.getModifierState("CapsLock"));
      if (event.key === "Shift") setShift(true);
      const el = document.activeElement;
      if (
        !(el instanceof HTMLInputElement) &&
        !(el instanceof HTMLTextAreaElement) &&
        !(el instanceof HTMLSelectElement) &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        inputRef.current?.focus();
      }
    };
    const up = (event: KeyboardEvent) => {
      pressed.delete(event.code);
      if (event.key === "Shift") setShift(false);
    };
    const clear = () => {
      pressed.clear();
      setShift(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);

  const changeSettings = useCallback((patch: Partial<Settings>) => {
    if (patch.memory) setHistoryMemoryMode(patch.memory);
    updateSettings(patch);
  }, []);

  const closeTour = useCallback(() => {
    setTourOpen(false);
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "done");
    } catch {
      // The tour can still be dismissed when storage is unavailable.
    }
    inputRef.current?.focus();
  }, []);

  const replayTour = useCallback(() => {
    setSettingsOpen(false);
    setTourStep(0);
    setTourOpen(true);
  }, []);

  const clearFromSettings = useCallback(() => {
    clearHistory();
    setSettingsOpen(false);
    inputRef.current?.focus();
  }, []);

  const send = useCallback(async () => {
    const text = inputValRef.current.trim();
    if (!text || busyRef.current) return;
    setInput("");

    if (text === "/help") {
      replaceHistory(
        [
          ...getHistorySnapshot(),
          { id: uid("u"), role: "user", content: text },
          { id: uid("h"), role: "system", content: copy.help },
        ],
        false,
      );
      return;
    }
    if (text === "/clear") {
      clearHistory();
      return;
    }

    // Context comes from this browser only, and only when the user allows it.
    const prior = settings.context
      ? getHistorySnapshot()
          .filter((line) => line.role === "user" || line.role === "assistant")
          .slice(-16)
          .map((line) => ({
            role: line.role as "user" | "assistant",
            content: line.content,
          }))
      : [];

    replaceHistory([
      ...getHistorySnapshot(),
      { id: uid("u"), role: "user", content: text },
    ]);

    const botId = uid("a");
    busyRef.current = true;
    setBusy(true);

    const upsertAssistant = (content: string) => {
      const current = getHistorySnapshot();
      if (current.some((line) => line.id === botId)) {
        replaceHistory(
          current.map((line) => (line.id === botId ? { ...line, content } : line)),
          false,
        );
      } else {
        replaceHistory(
          [...current, { id: botId, role: "assistant", content }],
          false,
        );
      }
    };

    let answer = "";
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: prior,
          language: settings.language,
          web: settings.liveWeb,
          debug: true,
        }),
      });
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        upsertAssistant(answer);
      }

      // Empty streams and literal placeholder replies are still answers: use
      // the local persona rather than ever showing "(no response)".
      if (!answer.trim() || /^\(?no response\)?$/i.test(answer.trim())) {
        answer = localReply(text, settings.language);
        upsertAssistant(answer);
      }
    } catch {
      if (!answer.trim()) {
        answer = localReply(text, settings.language);
        upsertAssistant(answer);
        replaceHistory(
          [
            ...getHistorySnapshot(),
            { id: uid("s"), role: "system", content: copy.offlineAnswer },
          ],
          false,
        );
      }
      // A partial cloud answer is kept as-is; duplicating it would be worse.
    } finally {
      replaceHistory(getHistorySnapshot(), true);
      busyRef.current = false;
      setBusy(false);
      inputRef.current?.focus();
    }
  }, [copy.help, copy.offlineAnswer, settings.context, settings.language, settings.liveWeb]);

  // Click on a 3D key -> act like a keystroke.
  const onKey = useCallback(
    (key: KeyDef) => {
      switch (key.kind) {
        case "enter":
          void send();
          break;
        case "backspace":
          setInput((previous) => previous.slice(0, -1));
          break;
        case "shift":
          setShift((previous) => !previous);
          break;
        case "caps":
          setCaps((previous) => !previous);
          break;
        case "tab":
          setInput((previous) => (previous.length < 499 ? `${previous}  ` : previous));
          break;
        case "space":
          setInput((previous) => (previous.length < 500 ? `${previous} ` : previous));
          break;
        case "char": {
          const letter = /^[a-z]$/.test(key.ch ?? "");
          const upper = letter ? caps !== shift : shift;
          const output = upper ? key.sh : key.ch;
          if (output) setInput((previous) => (previous.length < 500 ? previous + output : previous));
          setShift(false);
          break;
        }
        default:
          break;
      }
      inputRef.current?.focus();
    },
    [send, caps, shift],
  );

  return (
    <main className="relative h-[100dvh] w-screen max-w-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_80%,#0f2a1a_0%,#050806_65%)]">
      {webgl === true && (
        <KeyboardScene pressedRef={pressedRef} onKey={onKey} caps={caps} shift={shift} />
      )}
      {webgl === false && (
        <p className="absolute inset-x-0 bottom-6 z-10 px-6 text-center text-sm text-[#39ff88]/70">
          WebGL is unavailable in this browser, so the 3D keyboard is disabled. The terminal still works.
        </p>
      )}
      <Terminal
        lines={lines}
        input={input}
        onInput={setInput}
        onSubmit={() => void send()}
        busy={busy}
        mode={mode}
        caps={caps}
        shift={shift}
        inputRef={inputRef}
        language={settings.language as Language}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={changeSettings}
          onClear={clearFromSettings}
          onClose={() => setSettingsOpen(false)}
          onReplayTour={replayTour}
        />
      )}
      {tourOpen && !settingsOpen && (
        <QuickTour
          language={settings.language}
          step={tourStep}
          onStep={setTourStep}
          onClose={closeTour}
        />
      )}
    </main>
  );
}