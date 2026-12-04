// Offline KEYS-9000 persona used when cloud AI is unavailable.
// It is deterministic, local, and always returns a real answer.

import type { Language } from "./i18n";

const JOKES: Record<Language, string[]> = {
  en: [
    "Why did the keyboard go to therapy? Too many unresolved issues with its Escape key.",
    "I would tell you a UDP joke, but you might not get it.",
    "There are 10 kinds of people: those who understand binary and those who don't.",
    "My favourite key is Space. It gives everyone room to grow.",
  ],
  es: [
    "¿Por qué el teclado fue a terapia? Tenía demasiados problemas sin resolver con la tecla Escape.",
    "Te contaría un chiste de UDP, pero quizá no te llegue.",
    "Hay 10 tipos de personas: las que entienden binario y las que no.",
    "Mi tecla favorita es Espacio. Siempre deja sitio para crecer.",
  ],
  fr: [
    "Pourquoi le clavier est-il allé en thérapie ? Trop de problèmes non réglés avec sa touche Échap.",
    "Je te raconterais bien une blague UDP, mais tu risques de ne pas la recevoir.",
    "Il y a 10 sortes de gens : ceux qui comprennent le binaire et les autres.",
    "Ma touche préférée, c’est Espace. Elle laisse toujours de la place pour grandir.",
  ],
};

const TEXT = {
  en: {
    greeting: "GREETINGS, USER. KEYS-9000 is awake and fully caffeinated. Start typing, or press a key on the board.",
    identity: "I am KEYS-9000: a terminal-dwelling assistant with 64K of personality and zero bytes of regret.",
    help: "COMMANDS: /help shows this list. /clear wipes the screen and saved chat. Otherwise, just ask.",
    time: (time: string) => `My internal clock reads ${time}. Batteries not included.`,
    r3f: "React Three Fiber lets you build a three.js scene from React components. Every key here is a small animated piece of the scene.",
    keyboard: "Fun fact: QWERTY was shaped by typewriter mechanics, not speed. Press a few keys and watch the board light up.",
    code: "Keep the pieces small, make the next action obvious, and let the interface stream instead of making people wait.",
    thanks: "You are welcome. Gratitude received and filed somewhere safer than /dev/null.",
    bye: "Session suspended. The cursor will keep blinking for you.",
    questions: [
      (q: string) => `You asked “${q}”. I am running offline, so my answer is limited, but I am still here and listening.`,
      (q: string) => `“${q}” is a fair question. My best offline guess: start small, test the obvious thing, and keep what works.`,
    ],
    fallback: [
      (text: string) => `Message received: “${text}”. I am offline, but I am not ignoring you. Ask me about keyboards, code, or a joke.`,
      (text: string) => `ACK. ${text.split(/\s+/).filter(Boolean).length} words received. I am in local mode, so keep it to keyboards, React, time, or jokes.`,
      "Noted. Every keystroke makes this old machine a little happier.",
    ],
  },
  es: {
    greeting: "SALUDOS, USUARIO. KEYS-9000 está despierto y bien cargado de cafeína. Escribe o pulsa una tecla.",
    identity: "Soy KEYS-9000: un asistente de terminal con 64K de personalidad y cero bytes de arrepentimiento.",
    help: "COMANDOS: /help muestra esta lista. /clear borra la pantalla y el chat guardado. Para todo lo demás, solo pregunta.",
    time: (time: string) => `Mi reloj interno marca ${time}. Pilas no incluidas.`,
    r3f: "React Three Fiber permite construir una escena three.js con componentes React. Cada tecla es una pieza animada de esa escena.",
    keyboard: "Dato curioso: QWERTY nació por la mecánica de las máquinas de escribir, no por velocidad. Pulsa unas teclas y mira cómo se iluminan.",
    code: "Mantén las piezas pequeñas, haz obvia la siguiente acción y deja que la interfaz responda sin hacer esperar.",
    thanks: "De nada. Gratitud recibida y guardada en un lugar seguro.",
    bye: "Sesión suspendida. El cursor seguirá parpadeando por ti.",
    questions: [
      (q: string) => `Preguntaste “${q}”. Estoy sin conexión, así que mi respuesta es limitada, pero sigo aquí.`,
      (q: string) => `“${q}” es una buena pregunta. Sin conexión, mi mejor consejo es empezar pequeño y quedarse con lo que funciona.`,
    ],
    fallback: [
      (text: string) => `Mensaje recibido: “${text}”. Estoy sin conexión, pero no te ignoro. Pregunta por teclados, código o un chiste.`,
      (text: string) => `ACK. ${text.split(/\s+/).filter(Boolean).length} palabras recibidas. Estoy en modo local: teclados, React, hora o chistes.`,
      "Anotado. Cada pulsación hace un poco más feliz a esta vieja máquina.",
    ],
  },
  fr: {
    greeting: "SALUT, TOI. KEYS-9000 est réveillé et bien caféiné. Écris ou appuie sur une touche.",
    identity: "Je suis KEYS-9000 : un assistant de terminal avec 64K de personnalité et zéro octet de regret.",
    help: "COMMANDES : /help affiche cette liste. /clear efface l’écran et le chat enregistré. Sinon, demande simplement.",
    time: (time: string) => `Mon horloge interne indique ${time}. Piles non comprises.`,
    r3f: "React Three Fiber permet de construire une scène three.js avec des composants React. Chaque touche est une pièce animée de la scène.",
    keyboard: "Anecdote : QWERTY vient de la mécanique des machines à écrire, pas de la vitesse. Appuie sur quelques touches et regarde-les s’allumer.",
    code: "Garde les pièces petites, rends la prochaine action évidente et laisse l’interface répondre sans faire attendre.",
    thanks: "Avec plaisir. Gratitude reçue et rangée en lieu sûr.",
    bye: "Session suspendue. Le curseur continuera de clignoter pour toi.",
    questions: [
      (q: string) => `Tu as demandé « ${q} ». Je suis hors ligne, donc ma réponse est limitée, mais je suis bien là.`,
      (q: string) => `« ${q} » est une bonne question. Hors ligne, mon meilleur conseil : commence petit et garde ce qui marche.`,
    ],
    fallback: [
      (text: string) => `Message reçu : « ${text} ». Je suis hors ligne, mais je ne t’ignore pas. Demande un clavier, du code ou une blague.`,
      (text: string) => `ACK. ${text.split(/\s+/).filter(Boolean).length} mots reçus. Je suis en mode local : claviers, React, heure ou blagues.`,
      "Noté. Chaque frappe rend cette vieille machine un peu plus heureuse.",
    ],
  },
} as const;

function pick<T>(items: readonly T[], seed: number): T {
  return items[Math.abs(seed) % items.length];
}

function hash(value: string): number {
  let result = 0;
  for (let i = 0; i < value.length; i++) result = (result * 31 + value.charCodeAt(i)) | 0;
  return result;
}

export function localReply(input: string, language: Language = "en"): string {
  const text = input.trim();
  const lower = text.toLowerCase();
  const seed = hash(lower);
  const copy = TEXT[language] ?? TEXT.en;

  if (/^(hi|hello|hey|yo|greetings|hola|salut|bonjour)\b/.test(lower)) return copy.greeting;
  if (/\b(who|what) are you\b|\byour name\b|qui es-tu|quién eres/.test(lower)) return copy.identity;
  if (/\b(help|commands?|what can you do|aide|ayuda)\b/.test(lower)) return copy.help;
  if (/joke|funny|laugh|chiste|blague/.test(lower)) return pick(JOKES[language], seed);
  if (/\b(time|date|day|heure|fecha|hora)\b/.test(lower)) return copy.time(new Date().toUTCString());
  if (/react three fiber|r3f|three\.?js|3d/.test(lower)) return copy.r3f;
  if (/keyboard|keys?\b|typing|type\b|teclado|clavier/.test(lower)) return copy.keyboard;
  if (/next\.?js|react|typescript|javascript|code|program/.test(lower)) return copy.code;
  if (/\b(thanks|thank you|thx|gracias|merci)\b/.test(lower)) return copy.thanks;
  if (/\b(bye|goodbye|exit|quit|adiós|au revoir)\b/.test(lower)) return copy.bye;
  if (lower.endsWith("?") || lower.endsWith("¿") || lower.endsWith("？")) {
    return pick(copy.questions, seed)(text.slice(0, 80));
  }
  const fallback = pick<string | ((value: string) => string)>(copy.fallback, seed);
  return typeof fallback === "function" ? fallback(text.slice(0, 100)) : fallback;
}