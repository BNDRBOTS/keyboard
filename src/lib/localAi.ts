// Offline "KEYS-9000" persona used when no OPENROUTER_API_KEY is configured
// (or when the upstream provider is unreachable).

const JOKES = [
  "Why did the keyboard go to therapy? Too many unresolved issues with its Escape key.",
  "I would tell you a UDP joke, but you might not get it.",
  "There are 10 kinds of people: those who understand binary and those who don't.",
  "My favourite key is Space. It gives everyone room to grow.",
];

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

export function localReply(input: string): string {
  const text = input.trim();
  const t = text.toLowerCase();
  const h = hash(t);

  if (/^(hi|hello|hey|yo|greetings)\b/.test(t)) {
    return "GREETINGS, USER. KEYS-9000 online and fully caffeinated. Press any key on the board in front of you, or just start typing.";
  }
  if (/\b(who|what) are you\b|\byour name\b/.test(t)) {
    return "I am KEYS-9000, a terminal-dwelling assistant living inside a very clicky 3D keyboard. 64K of personality, zero bytes of regret.";
  }
  if (/\b(help|commands?|what can you do)\b/.test(t)) {
    return "I can chat about code, ideas, retro computing and keyboards. Try: 'tell me a joke', 'explain react three fiber', 'what time is it'. Type /clear to wipe the screen.";
  }
  if (/\bjoke|funny|laugh\b/.test(t)) {
    return pick(JOKES, h);
  }
  if (/\b(time|date|day)\b/.test(t)) {
    return `My internal clock reads ${new Date().toUTCString()}. Batteries not included.`;
  }
  if (/react three fiber|r3f|three\.?js|3d/.test(t)) {
    return "React Three Fiber lets you describe a three.js scene as React components. Every key you see is a mesh with its own state, animated each frame, and it reacts to your clicks and real key presses.";
  }
  if (/keyboard|keys?\b|typing|type\b/.test(t)) {
    return "Fun fact: the QWERTY layout was shaped by typewriter mechanics, not by speed. Every key here lights up when you press it, so try typing and watch the board.";
  }
  if (/next\.?js|react|typescript|javascript|code|program/.test(t)) {
    return "Good topic. Keep components small, push data fetching to the server, and stream whatever you can. Streaming is why my answers appear letter by letter, like it is 1983.";
  }
  if (/\b(thanks|thank you|thx)\b/.test(t)) {
    return "You are welcome. Gratitude received and stored in /dev/null with love.";
  }
  if (/\b(bye|goodbye|exit|quit)\b/.test(t)) {
    return "Session suspended. The cursor will keep blinking for you.";
  }
  if (t.endsWith("?")) {
    return pick(
      [
        `Interesting question: "${text.slice(0, 80)}". Running local mode, so my answers are limited. Set OPENROUTER_API_KEY on the server and I get a much bigger brain.`,
        `Query "${text.slice(0, 80)}" received. In local mode I can only guess, but my guess is: yes, probably, and have you tried turning it off and on again?`,
      ],
      h,
    );
  }
  return pick(
    [
      `Message received: "${text.slice(0, 100)}". Processing... done. Tell me more, or type 'help'.`,
      `ACK. ${text.split(/\s+/).length} words logged. I am in local mode, so ask me about keyboards, React or jokes.`,
      "Noted. Every keystroke you send makes this machine a little happier.",
    ],
    h,
  );
}
