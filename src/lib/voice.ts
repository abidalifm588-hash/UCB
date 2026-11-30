export const MESSAGE_SENTENCES = [
  "Hello Md. Amirul Islam.",
  "We are calling from the UCB Foreign Department desk.",
  "Your recent transaction has failed due to your passport limitation.",
  "As per foreign exchange regulations, international transfers exceeding your current passport endorsement quota cannot be completed.",
  "Please recharge your passport dollar endorsement limit at your nearest authorized branch or through our digital portal to resume seamless international transactions.",
  "Thank you for banking with us.",
];

const FEMALE_HINTS = [
  "aria", "jenny", "sonia", "libby", "michelle", "ava", "emma", "natasha", "clara", "zira", "hazel", "susan",
  "samantha", "karen", "moira", "tessa", "serena", "victoria", "allison", "fiona", "kate", "female", "woman",
  "google uk english female", "google us english",
];
const MALE_HINTS = ["male", "david", "mark", "guy", "ryan", "george", "daniel", "alex", "fred", "tom", "james", "thomas", "rishi", "oliver", "eric", "brandon"];

function score(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase();
  const lang = v.lang.replace("_", "-").toLowerCase();
  if (!lang.startsWith("en")) return -1000;
  let s = 0;
  if (/\bmale\b/.test(name) && !name.includes("female")) s -= 200;
  if (MALE_HINTS.some((h) => new RegExp(`\\b${h}\\b`).test(name)) && !name.includes("female")) s -= 200;
  if (FEMALE_HINTS.some((h) => name.includes(h))) s += 100;
  if (name.includes("female")) s += 60;
  // quality tiers
  if (name.includes("natural") || name.includes("neural")) s += 120;
  if (name.includes("online")) s += 40;
  if (name.includes("premium") || name.includes("enhanced")) s += 70;
  if (name.includes("google")) s += 50;
  if (name.includes("siri")) s += 60;
  if (!v.localService) s += 10;
  if (name.includes("compact") || name.includes("espeak")) s -= 80;
  // locale preference
  if (lang === "en-us") s += 12;
  else if (lang === "en-gb") s += 10;
  else if (lang === "en-au" || lang === "en-ca" || lang === "en-in") s += 4;
  return s;
}

export function pickBestFemaleVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return null;
  const ranked = [...voices].sort((a, b) => score(b) - score(a));
  return score(ranked[0]) > -1000 ? ranked[0] : null;
}

export function waitForVoices(timeout = 1500): Promise<void> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === "undefined" || speechSynthesis.getVoices().length) return resolve();
    const done = () => {
      speechSynthesis.removeEventListener("voiceschanged", done);
      resolve();
    };
    speechSynthesis.addEventListener("voiceschanged", done);
    setTimeout(done, timeout);
  });
}

export interface SpeakHandle {
  cancel: () => void;
}

/** Speaks sentences sequentially with natural pauses. Calls onDone once the entire message has finished. */
export function speakMessage(
  voice: SpeechSynthesisVoice | null,
  handlers: { onSentence?: (i: number) => void; onDone: () => void },
): SpeakHandle {
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const keep: SpeechSynthesisUtterance[] = []; // prevent GC of utterances (Chrome bug)

  const finish = () => {
    if (cancelled) return;
    cancelled = true;
    clearTimeout(timer);
    handlers.onDone();
  };

  if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") {
    // No speech support: simulate duration
    timer = setTimeout(finish, 25000);
    return { cancel: () => { cancelled = true; clearTimeout(timer); } };
  }

  speechSynthesis.cancel();

  const next = (i: number) => {
    if (cancelled) return;
    if (i >= MESSAGE_SENTENCES.length) return finish();
    handlers.onSentence?.(i);
    const text = MESSAGE_SENTENCES[i];
    const u = new SpeechSynthesisUtterance(text);
    keep.push(u);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    } else {
      u.lang = "en-US";
    }
    u.rate = 0.9;
    u.pitch = 1.0;
    u.volume = 1;

    let advanced = false;
    const advance = () => {
      if (advanced || cancelled) return;
      advanced = true;
      clearTimeout(timer);
      // well-paced pause between sentences
      timer = setTimeout(() => next(i + 1), i === 0 ? 600 : 450);
    };
    u.onend = advance;
    u.onerror = advance;
    // watchdog in case onend never fires
    timer = setTimeout(advance, Math.max(5000, text.length * 160));
    speechSynthesis.speak(u);
  };

  // short lead-in so the first word is not clipped
  timer = setTimeout(() => next(0), 500);

  return {
    cancel: () => {
      cancelled = true;
      clearTimeout(timer);
      speechSynthesis.cancel();
    },
  };
}
