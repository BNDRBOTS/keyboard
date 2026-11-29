export type KeyKind =
  | "char"
  | "enter"
  | "backspace"
  | "shift"
  | "caps"
  | "tab"
  | "space"
  | "mod";

export interface KeyDef {
  code: string; // KeyboardEvent.code
  label: string;
  w: number; // width in key units
  kind: KeyKind;
  ch?: string;
  sh?: string;
  x: number; // centre, in key units
  z: number;
}

type Spec = [code: string, label: string, w: number, kind: KeyKind, ch?: string, sh?: string];

const letters = (str: string): Spec[] =>
  str.split("").map((c) => [`Key${c}`, c, 1, "char", c.toLowerCase(), c] as Spec);

const ROWS: Spec[][] = [
  [
    ["Backquote", "`", 1, "char", "`", "~"],
    ["Digit1", "1", 1, "char", "1", "!"],
    ["Digit2", "2", 1, "char", "2", "@"],
    ["Digit3", "3", 1, "char", "3", "#"],
    ["Digit4", "4", 1, "char", "4", "$"],
    ["Digit5", "5", 1, "char", "5", "%"],
    ["Digit6", "6", 1, "char", "6", "^"],
    ["Digit7", "7", 1, "char", "7", "&"],
    ["Digit8", "8", 1, "char", "8", "*"],
    ["Digit9", "9", 1, "char", "9", "("],
    ["Digit0", "0", 1, "char", "0", ")"],
    ["Minus", "-", 1, "char", "-", "_"],
    ["Equal", "=", 1, "char", "=", "+"],
    ["Backspace", "BKSP", 2, "backspace"],
  ],
  [
    ["Tab", "TAB", 1.5, "tab"],
    ...letters("QWERTYUIOP"),
    ["BracketLeft", "[", 1, "char", "[", "{"],
    ["BracketRight", "]", 1, "char", "]", "}"],
    ["Backslash", "\\", 1.5, "char", "\\", "|"],
  ],
  [
    ["CapsLock", "CAPS", 1.75, "caps"],
    ...letters("ASDFGHJKL"),
    ["Semicolon", ";", 1, "char", ";", ":"],
    ["Quote", "'", 1, "char", "'", '"'],
    ["Enter", "ENTER", 2.25, "enter"],
  ],
  [
    ["ShiftLeft", "SHIFT", 2.25, "shift"],
    ...letters("ZXCVBNM"),
    ["Comma", ",", 1, "char", ",", "<"],
    ["Period", ".", 1, "char", ".", ">"],
    ["Slash", "/", 1, "char", "/", "?"],
    ["ShiftRight", "SHIFT", 2.75, "shift"],
  ],
  [
    ["ControlLeft", "CTRL", 2, "mod"],
    ["AltLeft", "ALT", 2, "mod"],
    ["Space", "", 7, "space"],
    ["AltRight", "ALT", 2, "mod"],
    ["ControlRight", "CTRL", 2, "mod"],
  ],
];

export const KEYBOARD_WIDTH = 15;

export const KEYS: KeyDef[] = ROWS.flatMap((row, r) => {
  let cursor = 0;
  return row.map(([code, label, w, kind, ch, sh]) => {
    const x = cursor + w / 2 - KEYBOARD_WIDTH / 2;
    cursor += w;
    return { code, label, w, kind, ch, sh, x, z: r - 2 };
  });
});
