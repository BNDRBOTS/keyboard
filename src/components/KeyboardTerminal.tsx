"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import Terminal, { type ChatLine } from "./Terminal";
import type { KeyDef } from "@/lib/keyboardLayout";

const KeyboardScene = dynamic(() => import("./KeyboardScene"), { ssr: false });

const BOOT: ChatLine[] = [
  { id: "boot-1", role: "system", content: "RETROTERM BIOS v2.6 .... OK" },
  { id: "boot-2", role: "system", content: "KEYS-9000 ONLINE. Type a message, or click the 3D keys. /help for commands." },
];

const HELP: ChatLine = {
  id: "help",
  role: "system",
  content: "COMMANDS: /help  show this list | /clear  wipe screen and saved history",
};

let counter = 0;
const uid = (p: string) => `${p}-${Date.now()}-${counter++}`;

function getSessionId(): string {
  try {
    const existing = localStorage.getItem("retroterm-session");
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `s${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    localStorage.setItem("retroterm-session", id);
    return id;
  } catch {
    return `s${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function KeyboardTerminal() {
  const [lines, setLines] = useState<ChatLine[]>(BOOT);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"cloud" | "local" | "unknown">("unknown");
  const [caps, setCaps] = useState(false);
  const [shift, setShift] = useState(false);
  const [webgl, setWebgl] = useState<boolean | null>(null);

  const pressedRef = useRef<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const sessionRef = useRef<string>("");
  const busyRef = useRef(false);
  const inputValRef = useRef("");
  inputValRef.current = input;

  // Boot: webgl check, session, history
  useEffect(() => {
    setWebgl(hasWebGL());
    const sid = getSessionId();
    sessionRef.current = sid;
    const ctrl = new AbortController();
    fetch(`/api/chat?sessionId=${encodeURIComponent(sid)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { mode: "cloud" | "local"; messages: ChatLine[] }) => {
        setMode(data.mode);
        if (data.messages.length) setLines((prev) => [...prev, ...data.messages]);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") setMode("unknown");
      });
    return () => ctrl.abort();
  }, []);

  // Physical keyboard -> light up 3D keys
  useEffect(() => {
    const pressed = pressedRef.current;
    const down = (e: KeyboardEvent) => {
      pressed.add(e.code);
      if (e.code === "CapsLock") setCaps(e.getModifierState("CapsLock"));
      const el = document.activeElement;
      if (!(el instanceof HTMLInputElement) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        inputRef.current?.focus();
      }
    };
    const up = (e: KeyboardEvent) => {
      pressed.delete(e.code);
    };
    const clear = () => pressed.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);

  const send = useCallback(async () => {
    const text = inputValRef.current.trim();
    if (!text || busyRef.current) return;
    setInput("");

    if (text === "/help") {
      setLines((p) => [...p, { id: uid("u"), role: "user", content: text }, { ...HELP, id: uid("h") }]);
      return;
    }
    if (text === "/clear") {
      setLines(BOOT);
      fetch(`/api/chat?sessionId=${encodeURIComponent(sessionRef.current)}`, { method: "DELETE" }).catch(() => {});
      return;
    }

    const botId = uid("a");
    setLines((p) => [...p, { id: uid("u"), role: "user", content: text }]);
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sessionRef.current, message: text }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      let started = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        const snapshot = acc;
        if (!started) {
          started = true;
          setLines((p) => [...p, { id: botId, role: "assistant", content: snapshot }]);
        } else {
          setLines((p) => p.map((l) => (l.id === botId ? { ...l, content: snapshot } : l)));
        }
      }
      if (!started) {
        setLines((p) => [...p, { id: botId, role: "assistant", content: "(no response)" }]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "unknown";
      setLines((p) => [
        ...p,
        { id: uid("e"), role: "system", content: `?? CONNECTION FAULT (${msg}). Press ENTER to retry your message.` },
      ]);
      setInput(text);
    } finally {
      busyRef.current = false;
      setBusy(false);
      inputRef.current?.focus();
    }
  }, []);

  // Click on a 3D key -> act like a keystroke
  const onKey = useCallback(
    (key: KeyDef) => {
      switch (key.kind) {
        case "enter":
          void send();
          break;
        case "backspace":
          setInput((p) => p.slice(0, -1));
          break;
        case "shift":
          setShift((s) => !s);
          break;
        case "caps":
          setCaps((c) => !c);
          break;
        case "tab":
          setInput((p) => (p.length < 499 ? p + "  " : p));
          break;
        case "space":
          setInput((p) => (p.length < 500 ? p + " " : p));
          break;
        case "char": {
          const letter = /^[a-z]$/.test(key.ch ?? "");
          const upper = letter ? caps !== shift : shift;
          const out = upper ? key.sh : key.ch;
          if (out) setInput((p) => (p.length < 500 ? p + out : p));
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
    <main className="relative h-dvh w-screen overflow-hidden bg-[radial-gradient(ellipse_at_50%_80%,#0f2a1a_0%,#050806_65%)]">
      {webgl === true && (
        <KeyboardScene pressedRef={pressedRef} onKey={onKey} caps={caps} shift={shift} />
      )}
      {webgl === false && (
        <p className="absolute inset-x-0 bottom-6 px-6 text-center text-sm text-[#39ff88]/70">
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
      />
    </main>
  );
}
