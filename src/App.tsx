import { useCallback, useEffect, useRef, useState } from "react";
import { Ringtone } from "./lib/ringtone";
import {
  MESSAGE_SENTENCES,
  pickBestFemaleVoice,
  speakMessage,
  waitForVoices,
  type SpeakHandle,
} from "./lib/voice";

type Phase = "idle" | "ringing" | "declined" | "connected" | "ended";

const fmt = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

const PhoneIcon = ({ className = "h-7 w-7", rotate = false }: { className?: string; rotate?: boolean }) => (
  <svg
    className={className}
    style={rotate ? { transform: "rotate(135deg)" } : undefined}
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z" />
  </svg>
);

function Avatar({ pulse }: { pulse?: boolean }) {
  return (
    <div className="relative flex h-28 w-28 items-center justify-center">
      {pulse && (
        <>
          <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/30" />
          <span className="absolute -inset-3 animate-pulse rounded-full bg-emerald-400/10" />
        </>
      )}
      <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-800 ring-4 ring-white/10">
        <span className="text-3xl font-semibold tracking-wider text-white">UCB</span>
      </div>
    </div>
  );
}

export default function App() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [finalSeconds, setFinalSeconds] = useState(0);
  const [sentence, setSentence] = useState(-1);
  const [voiceName, setVoiceName] = useState("");

  const ringtone = useRef<Ringtone | null>(null);
  const speaker = useRef<SpeakHandle | null>(null);
  const startedAt = useRef(0);
  const phaseRef = useRef<Phase>("idle");
  const declineTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const stopRing = () => {
    ringtone.current?.stop();
    ringtone.current = null;
  };

  // live timer
  useEffect(() => {
    if (phase !== "connected") return;
    const id = setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 250);
    return () => clearInterval(id);
  }, [phase]);

  // cleanup on unmount
  useEffect(
    () => () => {
      ringtone.current?.stop();
      speaker.current?.cancel();
      clearTimeout(declineTimer.current);
    },
    [],
  );

  const incoming = () => {
    // preload voices while ringing
    if (typeof speechSynthesis !== "undefined") speechSynthesis.getVoices();
    stopRing();
    const r = new Ringtone();
    r.start();
    ringtone.current = r;
    go("ringing");
  };

  const decline = () => {
    stopRing();
    go("declined");
    declineTimer.current = setTimeout(() => go("idle"), 2200);
  };

  const answer = useCallback(async () => {
    stopRing();
    startedAt.current = Date.now();
    setSeconds(0);
    setSentence(-1);
    go("connected");

    await waitForVoices();
    if (phaseRef.current !== "connected") return;
    const voice = pickBestFemaleVoice();
    setVoiceName(voice?.name ?? "");

    speaker.current = speakMessage(voice, {
      onSentence: setSentence,
      onDone: () => {
        const total = Math.max(0, Math.round((Date.now() - startedAt.current) / 1000));
        setFinalSeconds(total);
        speaker.current = null;
        go("ended");
      },
    });
  }, []);

  const reset = () => {
    speaker.current?.cancel();
    speaker.current = null;
    setSeconds(0);
    setSentence(-1);
    go("idle");
  };

  const mins = Math.floor(finalSeconds / 60);
  const secs = finalSeconds % 60;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-emerald-700 text-xs font-bold tracking-wider text-white">
            UCB
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold">UCB Foreign Department</p>
            <p className="text-xs text-slate-500">Official Communications Portal</p>
          </div>
        </div>
      </header>

      {/* Main portal */}
      <main className="mx-auto flex max-w-5xl flex-col items-center px-6 py-16 sm:py-24">
        <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-emerald-700">Secure Line</p>
        <h1 className="text-center text-3xl font-semibold tracking-tight sm:text-5xl">UCB Foreign Department</h1>
        <p className="mt-4 max-w-md text-center text-slate-500">
          Official desk for foreign exchange and international transaction notices. Incoming calls from the department
          appear below.
        </p>

        <button
          onClick={incoming}
          className="group mt-12 flex items-center gap-4 rounded-full border border-slate-200 bg-white px-8 py-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200"
        >
          <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/40" />
            <PhoneIcon className="relative h-6 w-6" />
          </span>
          <span className="text-left">
            <span className="block text-lg font-semibold">Incoming</span>
            <span className="block text-sm text-slate-500">Tap to receive a call</span>
          </span>
        </button>

        <div className="mt-20 grid w-full max-w-3xl gap-4 sm:grid-cols-3">
          {[
            ["Verified Caller", "Calls originate from the official UCB desk."],
            ["Foreign Exchange", "Endorsement and quota notifications."],
            ["Automated Notice", "Voice-guided message with call summary."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-sm font-semibold">{t}</p>
              <p className="mt-1 text-sm text-slate-500">{d}</p>
            </div>
          ))}
        </div>
      </main>

      {/* Declined toast (on main screen) */}
      {phase === "declined" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm">
          <div className="rounded-2xl bg-white px-10 py-8 text-center shadow-xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
              <PhoneIcon className="h-6 w-6" rotate />
            </div>
            <p className="text-xl font-semibold">Call Declined</p>
            <p className="mt-1 text-sm text-slate-500">Returning to main screen…</p>
          </div>
        </div>
      )}

      {/* Phone call overlay */}
      {(phase === "ringing" || phase === "connected") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm">
          <div className="flex h-[640px] max-h-full w-full max-w-sm flex-col items-center justify-between rounded-[2.5rem] bg-gradient-to-b from-slate-800 to-slate-950 px-8 py-12 text-white shadow-2xl">
            {phase === "ringing" ? (
              <>
                <div className="flex flex-col items-center gap-5 text-center">
                  <p className="text-sm tracking-wide text-slate-300">Incoming call…</p>
                  <Avatar pulse />
                  <div>
                    <p className="text-2xl font-semibold">UCB Foreign Department</p>
                    <p className="mt-1 text-sm text-slate-400">Official Line</p>
                  </div>
                </div>
                <div className="flex w-full justify-between px-4">
                  <div className="flex flex-col items-center gap-2">
                    <button
                      onClick={decline}
                      aria-label="Decline"
                      className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 shadow-lg transition hover:bg-red-600 active:scale-95"
                    >
                      <PhoneIcon rotate />
                    </button>
                    <span className="text-sm text-slate-300">Decline</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <button
                      onClick={answer}
                      aria-label="Answer"
                      className="flex h-16 w-16 animate-bounce items-center justify-center rounded-full bg-emerald-500 shadow-lg transition hover:bg-emerald-600 active:scale-95"
                    >
                      <PhoneIcon />
                    </button>
                    <span className="text-sm text-slate-300">Answer</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col items-center gap-5 text-center">
                  <p className="text-sm tracking-wide text-emerald-400">Connected</p>
                  <Avatar />
                  <div>
                    <p className="text-2xl font-semibold">UCB Foreign Department</p>
                    <p className="mt-2 font-mono text-3xl tabular-nums text-white">{fmt(seconds)}</p>
                  </div>
                </div>

                <div className="w-full">
                  <div className="mb-4 flex h-8 items-end justify-center gap-1" aria-hidden>
                    {Array.from({ length: 14 }).map((_, i) => (
                      <span
                        key={i}
                        className="w-1 animate-pulse rounded-full bg-emerald-400"
                        style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${i * 90}ms` }}
                      />
                    ))}
                  </div>
                  <div className="min-h-[88px] rounded-xl bg-white/5 p-4 text-center text-sm leading-relaxed text-slate-200">
                    {sentence >= 0 ? MESSAGE_SENTENCES[sentence] : "Connecting…"}
                  </div>
                  {voiceName && (
                    <p className="mt-2 text-center text-[11px] text-slate-500">Voice: {voiceName}</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Post-call summary */}
      {phase === "ended" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              <PhoneIcon className="h-6 w-6" rotate />
            </div>
            <h2 className="text-3xl font-semibold tracking-tight">Call Ended</h2>
            <p className="mt-1 text-sm text-slate-500">UCB Foreign Department</p>

            <div className="my-8 rounded-xl bg-slate-50 py-6">
              <p className="text-xs font-medium uppercase tracking-widest text-slate-400">Call Duration</p>
              <p className="mt-2 font-mono text-5xl font-semibold tabular-nums">{fmt(finalSeconds)}</p>
              <p className="mt-3 text-sm text-slate-600">
                Call Duration: {mins} {mins === 1 ? "minute" : "minutes"} {secs} {secs === 1 ? "second" : "seconds"}
              </p>
            </div>

            <button
              onClick={reset}
              className="w-full rounded-lg bg-emerald-700 py-3 font-medium text-white transition hover:bg-emerald-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200"
            >
              Back to Portal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
