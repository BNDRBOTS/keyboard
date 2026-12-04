"use client";

// User-facing choices only. No conversation content is ever stored here.

import { isLanguage, type Language } from "./i18n";

export type MemoryMode = "device" | "session" | "off";

export interface Settings {
  language: Language;
  memory: MemoryMode;
  context: boolean;
  liveWeb: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  language: "en",
  memory: "device",
  context: true,
  liveWeb: true,
};

export const SETTINGS_STORAGE_KEY = "retroterm-settings-v1";

let cache: Settings | undefined;
const listeners = new Set<() => void>();

function sanitize(value: unknown): Settings {
  if (!value || typeof value !== "object") return { ...DEFAULT_SETTINGS };
  const raw = value as Record<string, unknown>;
  return {
    language: isLanguage(raw.language) ? raw.language : DEFAULT_SETTINGS.language,
    memory:
      raw.memory === "device" || raw.memory === "session" || raw.memory === "off"
        ? raw.memory
        : DEFAULT_SETTINGS.memory,
    context: typeof raw.context === "boolean" ? raw.context : DEFAULT_SETTINGS.context,
    liveWeb: typeof raw.liveWeb === "boolean" ? raw.liveWeb : DEFAULT_SETTINGS.liveWeb,
  };
}

function readStorage(): Settings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

export function getSettingsSnapshot(): Settings {
  if (cache === undefined) cache = readStorage();
  return cache;
}

export function getSettingsServerSnapshot(): Settings {
  return DEFAULT_SETTINGS;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const next = sanitize({ ...getSettingsSnapshot(), ...patch });
  cache = next;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Preferences still apply for this page when storage is unavailable.
  }
  emit();
  return next;
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SETTINGS_STORAGE_KEY && event.key !== null) return;
    cache = readStorage();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export { sanitize as sanitizeSettings };