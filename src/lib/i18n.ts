export type Language = "en" | "es" | "fr";

export const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: "en", label: "English" },
  { id: "es", label: "Español" },
  { id: "fr", label: "Français" },
];

export interface Copy {
  bootBios: string;
  bootReady: string;
  help: string;
  placeholder: string;
  receiving: string;
  send: string;
  settings: string;
  online: string;
  local: string;
  connecting: string;
  tourKicker: string;
  tourTitles: [string, string, string];
  tourBodies: [string, string, string];
  skip: string;
  next: string;
  startTyping: string;
  settingsTitle: string;
  settingsIntro: string;
  language: string;
  languageHint: string;
  memory: string;
  memoryDevice: string;
  memoryDeviceHint: string;
  memorySession: string;
  memorySessionHint: string;
  memoryOff: string;
  memoryOffHint: string;
  context: string;
  contextHint: string;
  liveWeb: string;
  liveWebHint: string;
  clearChat: string;
  clearChatHint: string;
  clearButton: string;
  quickTour: string;
  quickTourHint: string;
  replay: string;
  privacyNote: string;
  done: string;
  on: string;
  off: string;
  close: string;
  offlineAnswer: string;
  connectionLost: string;
}

const en: Copy = {
  bootBios: "RETROTERM BIOS v2.6 .... OK",
  bootReady: "KEYS-9000 ONLINE. Type a message, or tap the keys. /help for commands.",
  help: "COMMANDS: /help  show this list | /clear  wipe the screen and saved chat",
  placeholder: "type here or tap the keys below",
  receiving: "listening...",
  send: "SEND",
  settings: "SETTINGS",
  online: "ONLINE",
  local: "LOCAL",
  connecting: "...",
  tourKicker: "QUICK TOUR",
  tourTitles: ["Your keyboard is alive.", "Just say it.", "You make the rules."],
  tourBodies: [
    "Tap any key on the board. It lands in the glowing terminal, just like a real keyboard.",
    "Type in the glowing line and press Enter. KEYS-9000 answers right here.",
    "Settings holds language, memory, and live web answers. Change them whenever you like.",
  ],
  skip: "Skip",
  next: "Next",
  startTyping: "Start typing",
  settingsTitle: "Make it yours",
  settingsIntro: "Plain choices. They take effect right away.",
  language: "Language",
  languageHint: "Buttons and KEYS-9000 answers use this language.",
  memory: "Chat memory",
  memoryDevice: "This device",
  memoryDeviceHint: "Restores this chat after you close or reload the page.",
  memorySession: "This tab",
  memorySessionHint: "Keeps the chat through reloads, then forgets it when the tab closes.",
  memoryOff: "Do not save",
  memoryOffHint: "Nothing is written to browser storage. Refreshing starts clean.",
  context: "Remember the conversation",
  contextHint: "Sends recent messages so follow-ups make sense. Off sends only the new message.",
  liveWeb: "Live web answers",
  liveWebHint: "Lets KEYS-9000 check current public websites and put real source links in answers.",
  clearChat: "Clear this chat",
  clearChatHint: "Erases the conversation from this screen and browser storage.",
  clearButton: "Clear now",
  quickTour: "Quick tour",
  quickTourHint: "A ten-second lap around the keyboard.",
  replay: "Show me again",
  privacyNote: "No account. No chat database. Your conversation is stored only by the memory choice above.",
  done: "Done",
  on: "On",
  off: "Off",
  close: "Close",
  offlineAnswer: "The cloud link dropped, so KEYS-9000 answered offline.",
  connectionLost: "Connection lost. Your words are back in the input line.",
};

const es: Copy = {
  bootBios: "RETROTERM BIOS v2.6 .... OK",
  bootReady: "KEYS-9000 EN LÍNEA. Escribe un mensaje o toca las teclas. /help para comandos.",
  help: "COMANDOS: /help  ver esta lista | /clear  borrar la pantalla y el chat guardado",
  placeholder: "escribe aquí o toca las teclas",
  receiving: "escuchando...",
  send: "ENVIAR",
  settings: "AJUSTES",
  online: "EN LÍNEA",
  local: "LOCAL",
  connecting: "...",
  tourKicker: "VISITA RÁPIDA",
  tourTitles: ["Tu teclado está vivo.", "Solo dilo.", "Tú pones las reglas."],
  tourBodies: [
    "Toca cualquier tecla del tablero. Aparece en la terminal luminosa, como en un teclado real.",
    "Escribe en la línea luminosa y pulsa Enter. KEYS-9000 responde aquí mismo.",
    "En Ajustes puedes cambiar idioma, memoria y respuestas web en vivo cuando quieras.",
  ],
  skip: "Saltar",
  next: "Siguiente",
  startTyping: "Empezar",
  settingsTitle: "Hazlo tuyo",
  settingsIntro: "Opciones claras. Se aplican al instante.",
  language: "Idioma",
  languageHint: "Los botones y las respuestas de KEYS-9000 usan este idioma.",
  memory: "Memoria del chat",
  memoryDevice: "Este dispositivo",
  memoryDeviceHint: "Recupera el chat al cerrar o recargar la página.",
  memorySession: "Esta pestaña",
  memorySessionHint: "Conserva el chat al recargar y lo olvida al cerrar la pestaña.",
  memoryOff: "No guardar",
  memoryOffHint: "No escribe nada en el almacenamiento del navegador. Al recargar, empiezas de cero.",
  context: "Recordar la conversación",
  contextHint: "Envía mensajes recientes para entender el seguimiento. Desactivado, envía solo el mensaje nuevo.",
  liveWeb: "Respuestas web en vivo",
  liveWebHint: "Permite consultar sitios públicos actuales y poner enlaces reales a las fuentes en las respuestas.",
  clearChat: "Borrar este chat",
  clearChatHint: "Elimina la conversación de la pantalla y del almacenamiento del navegador.",
  clearButton: "Borrar ahora",
  quickTour: "Visita rápida",
  quickTourHint: "Una vuelta de diez segundos por el teclado.",
  replay: "Ver otra vez",
  privacyNote: "Sin cuenta. Sin base de datos de chats. La conversación solo se guarda según la opción de memoria anterior.",
  done: "Listo",
  on: "Sí",
  off: "No",
  close: "Cerrar",
  offlineAnswer: "Falló el enlace con la nube, así que KEYS-9000 respondió sin conexión.",
  connectionLost: "Conexión perdida. Tus palabras volvieron a la línea de entrada.",
};

const fr: Copy = {
  bootBios: "RETROTERM BIOS v2.6 .... OK",
  bootReady: "KEYS-9000 EN LIGNE. Écris un message ou touche les touches. /help pour les commandes.",
  help: "COMMANDES : /help  afficher la liste | /clear  effacer l’écran et le chat enregistré",
  placeholder: "écris ici ou touche les touches",
  receiving: "écoute...",
  send: "ENVOYER",
  settings: "RÉGLAGES",
  online: "EN LIGNE",
  local: "LOCAL",
  connecting: "...",
  tourKicker: "VISITE RAPIDE",
  tourTitles: ["Ton clavier est vivant.", "Dis-le, simplement.", "C’est toi qui décides."],
  tourBodies: [
    "Touche une touche du clavier. Elle s’affiche dans le terminal lumineux, comme sur un vrai clavier.",
    "Écris sur la ligne lumineuse et appuie sur Entrée. KEYS-9000 répond ici.",
    "Les réglages contiennent la langue, la mémoire et les réponses web en direct. Change-les quand tu veux.",
  ],
  skip: "Passer",
  next: "Suivant",
  startTyping: "Commencer",
  settingsTitle: "À toi de jouer",
  settingsIntro: "Des choix clairs. Ils agissent tout de suite.",
  language: "Langue",
  languageHint: "Les boutons et les réponses de KEYS-9000 utilisent cette langue.",
  memory: "Mémoire du chat",
  memoryDevice: "Cet appareil",
  memoryDeviceHint: "Retrouve ce chat après avoir fermé ou rechargé la page.",
  memorySession: "Cet onglet",
  memorySessionHint: "Garde le chat pendant les rechargements, puis l’oublie à la fermeture de l’onglet.",
  memoryOff: "Ne pas enregistrer",
  memoryOffHint: "N’écrit rien dans le stockage du navigateur. Un rechargement repart de zéro.",
  context: "Suivre la conversation",
  contextHint: "Envoie les messages récents pour comprendre les suites. Désactivé, envoie seulement le nouveau message.",
  liveWeb: "Réponses web en direct",
  liveWebHint: "Permet de consulter des sites publics actuels et d’ajouter de vrais liens sources dans les réponses.",
  clearChat: "Effacer ce chat",
  clearChatHint: "Efface la conversation de l’écran et du stockage du navigateur.",
  clearButton: "Effacer",
  quickTour: "Visite rapide",
  quickTourHint: "Un tour du clavier en dix secondes.",
  replay: "Revoir",
  privacyNote: "Aucun compte. Aucune base de conversations. Le chat est conservé uniquement selon le choix de mémoire ci-dessus.",
  done: "Terminé",
  on: "Oui",
  off: "Non",
  close: "Fermer",
  offlineAnswer: "La liaison cloud a lâché, alors KEYS-9000 a répondu hors ligne.",
  connectionLost: "Connexion perdue. Ton texte est revenu dans la ligne de saisie.",
};

export const COPY: Record<Language, Copy> = { en, es, fr };

export function getCopy(language: Language): Copy {
  return COPY[language] ?? en;
}

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "es" || value === "fr";
}

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
};