"use client";

// Browser-only chat history. The server keeps no memory of conversations.

import { getSettingsSnapshot, type MemoryMode } from "./settings";

export type ChatRole = "user" | "assistant" | "system";

export interface ChatLine {
  id: string;
  role: ChatRole;
  content: string;
}

const STORAGE_KEY = "retroterm-history-v1";
const MAX_LINES = 100;
const MAX_CONTENT = 8_000;
const EMPTY: ChatLine[] = [];

let cache: ChatLine[] | undefined;
let memoryMode: MemoryMode | undefined;
const listeners = new Set<() => void>();

function sanitize(value: unknown): ChatLine[] {
  if (!Array.isArray(value)) return [];
  const out: ChatLine[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const { id, role, content } = item as Record<string, unknown>;
    if (typeof id !== "string" || id.length === 0 || id.length > 128) continue;
    if (role !== "user" && role !== "assistant" && role !== "system") continue;
    if (typeof content !== "string" || content.length > MAX_CONTENT) continue;
    out.push({ id, role, content });
  }
  return out.slice(-MAX_LINES);
}

function currentMode(): MemoryMode {
  if (memoryMode === undefined) memoryMode = getSettingsSnapshot().memory;
  return memoryMode;
}

function readStorage(mode = currentMode()): ChatLine[] {
  if (mode === "off") return [];
  try {
    const storage = mode === "device" ? window.localStorage : window.sessionStorage;
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

function persisted(lines: ChatLine[]): ChatLine[] {
  // System/help/error lines are ephemeral; only the conversation is saved.
  return lines
    .filter((line) => line.role === "user" || line.role === "assistant")
    .slice(-MAX_LINES);
}

function removeStored(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable; the visible conversation still works.
  }
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable; the visible conversation still works.
  }
}

function writeStorage(lines: ChatLine[]): void {
  const mode = currentMode();
  if (mode === "off") {
    removeStored();
    return;
  }
  try {
    const storage = mode === "device" ? window.localStorage : window.sessionStorage;
    storage.setItem(STORAGE_KEY, JSON.stringify(persisted(lines)));
  } catch {
    // Private mode/quota must never break the chat itself.
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

/**
 * Applies a memory choice immediately. Leaving a persistent mode removes the
 * old copy so a privacy choice cannot leave a hidden duplicate behind.
 */
export function setHistoryMemoryMode(mode: MemoryMode): void {
  const previous = currentMode();
  const visible = cache ?? readStorage(previous);
  memoryMode = mode;
  cache = visible;

  if (previous === "device" && mode !== "device") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore unavailable storage
    }
  }
  if (previous === "session" && mode !== "session") {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore unavailable storage
    }
  }
  if (mode === "off") removeStored();
  else writeStorage(visible);
  emit();
}

export function getHistorySnapshot(): ChatLine[] {
  if (cache === undefined) cache = readStorage();
  return cache;
}

export function getHistoryServerSnapshot(): ChatLine[] {
  return EMPTY;
}

export function subscribeHistory(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    cache = readStorage();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function replaceHistory(next: ChatLine[], persist = true): void {
  cache = next.slice(-MAX_LINES);
  if (persist) writeStorage(cache);
  emit();
}

export function clearHistory(): void {
  cache = [];
  removeStored();
  emit();
}

export const HISTORY_STORAGE_KEY = STORAGE_KEY;