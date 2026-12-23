import { useCallback, useEffect, useRef, useState } from "react";
import { Music, RotateCcw, VolumeX } from "lucide-react";
import coupleUrl from "@/assets/images/couple.jpg";
import frameUrl from "@/assets/images/frame.webp";
import qrUrl from "@/assets/images/qr.png";
import musicUrl from "@/assets/audio/music.mp3";
import "./invitation.css";

const STAGE_W = 720;
const STAGE_H = 1280;
// The show runs a little past the song (which ends at ~56 s) so the event
// details stay long enough to read and scan the QR.
const SHOW_END = 70;
const FADE_TO_BLACK_AT = 69;
const REPLAY_AT = 70.3;

// Lines appear exactly when they are sung in the track (vocal onsets measured
// from the audio: 8.5, 17.3, 23.75, 32.95, 41.8, 51.85 s).
const POEM = [
  "عمری به هر کوی و گذر گشتم که پیدایت کنم",
  "اکنون که پیدا کرده‌ام بنشین تماشایت کنم",
  "بنشین که با من هر نظر با چشم دل با چشم سر",
  "هر لحظه خود را مست‌تر از روی زیبایت کنم",
  "ای چشم تو شیشه عمر من",
  "آغوش تو غربتم روتم",
];

type FadeStep = { at: number; dur: number; dy: number };

const FADE_STEPS = {
  basmala: { at: 3.9, dur: 1.0, dy: 10 },
  surnames: { at: 5.6, dur: 0.9, dy: 8 },
  hearts: { at: 7.0, dur: 0.7, dy: 8 },
  poem0: { at: 8.5, dur: 0.9, dy: 14 },
  poem1: { at: 17.3, dur: 0.9, dy: 14 },
  poem2: { at: 23.75, dur: 0.9, dy: 14 },
  poem3: { at: 32.95, dur: 0.9, dy: 14 },
  poem4: { at: 41.8, dur: 0.9, dy: 14 },
  poem5: { at: 51.85, dur: 0.9, dy: 14 },
  attr: { at: 53.6, dur: 0.9, dy: 10 },
  closing: { at: 56.2, dur: 1.0, dy: 12 },
  dTitle: { at: 58.5, dur: 0.9, dy: 10 },
  dDate: { at: 59.4, dur: 0.9, dy: 12 },
  dTime: { at: 60.0, dur: 0.9, dy: 10 },
  dVenue: { at: 60.6, dur: 0.9, dy: 12 },
  dAddr: { at: 61.2, dur: 0.9, dy: 8 },
  qr: { at: 62.2, dur: 0.9, dy: 10 },
  dHint: { at: 63.0, dur: 0.8, dy: 8 },
  dNote: { at: 63.8, dur: 0.9, dy: 8 },
} satisfies Record<string, FadeStep>;

type FadeStepId = keyof typeof FADE_STEPS;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);

function HeartOrnament() {
  return (
    <svg viewBox="0 0 46 26" width="42" height="24" aria-hidden="true" style={{ transform: "rotate(-10deg)" }}>
      <path d="M2 18.5 C0.8 10 6 2.8 13 2.8 C19 2.8 22 9 20 14.2 C18.2 18.8 9.8 21.8 4.5 20.2 Z" fill="#161616" />
      <path d="M24 18.5 C22.8 10 28 2.8 35 2.8 C41 2.8 44 9 42 14.2 C40.2 18.8 31.8 21.8 26.5 20.2 Z" fill="#161616" />
    </svg>
  );
}

type Mode = "gate" | "playing" | "ended";

export default function Invitation() {
  const stageRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const els = useRef<Partial<Record<FadeStepId | "names" | "vline1" | "vline2" | "title" | "details" | "poemWrap" | "photo" | "photoWrap" | "veil" | "frame" | "end" | "gate" | "sound", HTMLElement | null>>>({});

  const setEl = (key: keyof typeof els.current) => (node: HTMLElement | null) => {
    els.current[key] = node;
  };

  const [scale, setScale] = useState(() =>
    typeof window === "undefined" ? 1 : Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H),
  );
  const [mode, setMode] = useState<Mode>("gate");
  const [gateReady, setGateReady] = useState(false);
  const [muted, setMuted] = useState(false);

  const clock = useRef({ offset: 0, wall: 0, running: false });
  const modeRef = useRef<Mode>("gate");
  const mutedRef = useRef(false);
  const rafRef = useRef(0);
  const silentRef = useRef(false);

  modeRef.current = mode;
  mutedRef.current = muted;

  const now = () => clock.current.offset + (performance.now() - clock.current.wall) / 1000;

  /* ---------- render a frame of the timeline ---------- */
  const render = useCallback(() => {
    const e = els.current;
    const t = modeRef.current === "gate" ? 0 : now();

    // background photo: gentle push-in, then blur + cream veil
    const intro = ease(t / 3.2);
    const drift = clamp01((t - 3) / 29);
    if (e.photo) e.photo.style.transform = `scale(${(1.06 - 0.06 * intro + 0.03 * drift).toFixed(4)})`;
    const veil = ease((t - 2.7) / 1.2);
    if (e.veil) e.veil.style.opacity = veil.toFixed(4);
    if (e.photoWrap)
      e.photoWrap.style.filter = `blur(${(veil * 4).toFixed(2)}px) saturate(${(1 - veil * 0.08).toFixed(3)})`;
    if (e.frame) e.frame.style.opacity = (0.95 * ease((t - 3.4) / 1.0)).toFixed(4);

    // title section in/out
    const titleIn = clamp01((t - 3.6) / 0.4);
    const titleOut = 1 - clamp01((t - 57.4) / 0.8);
    if (e.title) e.title.style.opacity = (titleIn * titleOut).toFixed(4);
    if (e.details) e.details.style.opacity = clamp01((t - 58.0) / 0.8).toFixed(4);

    // names: wipe reveal from right to left
    const np = ease((t - 4.6) / 2.0);
    if (e.names) {
      e.names.style.opacity = t >= 4.6 ? "1" : "0";
      e.names.style.clipPath = `inset(0 0 0 ${((1 - np) * 100).toFixed(2)}%)`;
      e.names.style.transform = `scale(${(1.05 - 0.05 * np).toFixed(4)})`;
    }

    // poem block drifts down slightly as lines are added
    if (e.poemWrap) e.poemWrap.style.transform = `translateY(${(10 * clamp01((t - 23.75) / 6)).toFixed(2)}px)`;

    // fades
    (Object.keys(FADE_STEPS) as FadeStepId[]).forEach(id => {
      const el = e[id];
      if (!el) return;
      const s = FADE_STEPS[id];
      const p = ease((t - s.at) / s.dur);
      el.style.opacity = p.toFixed(4);
      const ty = id === "qr" ? 0 : (1 - p) * s.dy;
      const sc = id === "qr" ? 0.92 + 0.08 * p : 1;
      el.style.transform = `translateY(${ty.toFixed(2)}px) scale(${sc.toFixed(4)})`;
    });

    // vertical divider lines grow from top
    if (e.vline1) e.vline1.style.transform = `scaleY(${ease((t - 32.3) / 1.0).toFixed(4)})`;
    if (e.vline2) e.vline2.style.transform = `scaleY(${ease((t - 34.6) / 0.8).toFixed(4)})`;

    // end fade + gate fade-out + sound button
    if (e.end) e.end.style.opacity = clamp01((t - FADE_TO_BLACK_AT) / (SHOW_END - FADE_TO_BLACK_AT)).toFixed(4);
    if (e.gate && modeRef.current !== "gate") {
      const g = 1 - clamp01(t / 0.7);
      e.gate.style.opacity = g.toFixed(4);
      e.gate.style.pointerEvents = "none";
    }
    if (e.sound) e.sound.classList.toggle("is-on", modeRef.current !== "gate");

    if (t >= REPLAY_AT && modeRef.current === "playing") {
      clock.current.offset += performance.now() - clock.current.wall;
      clock.current.wall = performance.now();
      clock.current.running = false;
      modeRef.current = "ended";
      setMode("ended");
    }
  }, []);

  const loop = useCallback(() => {
    render();
    if (clock.current.running) rafRef.current = requestAnimationFrame(loop);
  }, [render]);

  /* ---------- start / replay / visibility ---------- */
  const startClock = useCallback(
    (from = 0) => {
      clock.current.offset = from;
      clock.current.wall = performance.now();
      clock.current.running = true;
      modeRef.current = "playing";
      setMode("playing");
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(loop);
    },
    [loop],
  );

  const start = useCallback(() => {
    if (modeRef.current !== "gate") return;
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      audio.muted = mutedRef.current;
      audio.play().catch(() => undefined);
    }
    startClock(0);
  }, [startClock]);

  const replay = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(() => undefined);
    }
    startClock(0);
  }, [startClock]);

  const toggleSound = useCallback(() => {
    const audio = audioRef.current;
    setMuted(m => {
      const next = !m;
      if (audio) {
        audio.muted = next;
        if (!next && audio.paused && modeRef.current === "playing") {
          audio.currentTime = now();
          audio.play().catch(() => undefined);
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    // resize the 720x1280 stage to fit any screen (full-bleed on phones)
    const onResize = () => {
      setScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
      render();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);

    // pause the clock while the tab is hidden
    const onVis = () => {
      const audio = audioRef.current;
      if (document.hidden) {
        if (clock.current.running) {
          clock.current.offset = now();
          clock.current.running = false;
          cancelAnimationFrame(rafRef.current);
        }
        audio?.pause();
      } else if (modeRef.current === "playing" && !clock.current.running) {
        clock.current.wall = performance.now();
        clock.current.running = true;
        if (audio && !silentRef.current) {
          audio.currentTime = clock.current.offset;
          audio.play().catch(() => undefined);
        }
        rafRef.current = requestAnimationFrame(loop);
      }
    };
    document.addEventListener("visibilitychange", onVis);

    // wait for the Nastaliq font before showing the gate, then handle ?t= test jumps
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (cancelled) return;
      const param = Number(new URLSearchParams(window.location.search).get("t"));
      if (Number.isFinite(param) && param > 0) {
        silentRef.current = true;
        clock.current = { offset: param, wall: performance.now(), running: param < SHOW_END };
        modeRef.current = param >= REPLAY_AT ? "ended" : "playing";
        setMode(modeRef.current);
        if (clock.current.running) rafRef.current = requestAnimationFrame(loop);
        else render();
      } else {
        setGateReady(true);
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="inv-root" ref={rootRef} onClick={mode === "gate" && gateReady ? start : undefined}>
      <div
        className="inv-stage"
        ref={stageRef}
        style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <div className="inv-photo-wrap" ref={setEl("photoWrap")}>
          <div className="inv-photo" ref={setEl("photo")} style={{ backgroundImage: `url(${coupleUrl})` }} />
        </div>
        <div className="inv-veil" ref={setEl("veil")} />
        <div className="inv-frame" ref={setEl("frame")} style={{ backgroundImage: `url(${frameUrl})` }} />

        {/* ---------- title & poem ---------- */}
        <div ref={setEl("title")} style={{ position: "absolute", inset: 0 }}>
          <div className="inv-text inv-basmala" ref={setEl("basmala")}>به نام پروردگار مهر</div>
          <div className="inv-names inv-text" ref={setEl("names")}>نادیا و مجتبی</div>
          <div className="inv-surnames inv-text" ref={setEl("surnames")}>
            فتوحی<span className="dash">_</span>زارع
          </div>
          <div className="inv-hearts inv-text" ref={setEl("hearts")}>
            <HeartOrnament />
          </div>
          <div className="inv-poem" ref={setEl("poemWrap")}>
            {POEM.map((line, i) => (
              <div
                className="inv-line"
                key={line}
                ref={setEl(`poem${i}` as FadeStepId)}
              >
                {line}
              </div>
            ))}
          </div>
          <div className="inv-attr" ref={setEl("attr")}>
            برزا<span className="dash">_</span>آقاباری
          </div>
          <div className="inv-text inv-closing" ref={setEl("closing")}>حضور پر مهرتان گرمابخش بزم عشق است</div>
        </div>

        {/* ---------- event details ---------- */}
        <div className="inv-details" ref={setEl("details")}>
          <div className="inv-text inv-dtitle" ref={setEl("dTitle")}>موعد دیدار ما</div>
          <div className="inv-vline inv-vline-1" ref={setEl("vline1")} />
          <div className="inv-text inv-date" ref={setEl("dDate")}>جمعه / ۲ / بهمن / ۱۴۰۵</div>
          <div className="inv-text inv-time" ref={setEl("dTime")}>از ساعت ۳ بعد از ظهر تا ۶ عصر</div>
          <div className="inv-vline inv-vline-2" ref={setEl("vline2")} />
          <div className="inv-text inv-venue" ref={setEl("dVenue")}>میزبان شماییم در «تالار فرهنگیان» صفائیه</div>
          <div className="inv-text inv-addr" ref={setEl("dAddr")}>یزد، بلوار تیمسار فلاحی، خیابان عدالت، سالن یاقوت</div>
          <div className="inv-qr" ref={setEl("qr")} style={{ backgroundImage: `url(${qrUrl})` }} />
          <div className="inv-text inv-hint" ref={setEl("dHint")}>
            جهت مسیریابی <span className="latin">QR</span> را اسکن کنید
          </div>
          <div className="inv-text inv-note" ref={setEl("dNote")}>چنانچه افتخار میزبانی از شما را نداریم، لطفا ما را مطلع فرمایید.</div>
        </div>

        <div className="inv-end" ref={setEl("end")} />

        {/* ---------- entry gate (needed so the music may play on tap) ---------- */}
        {mode === "gate" && (
          <div className={`inv-gate ${gateReady ? "is-ready" : ""}`} ref={setEl("gate")}>
            <div className="inv-gate-basmala">به نام پروردگار مهر</div>
            <div className="inv-gate-names">نادیا و مجتبی</div>
            <div className="inv-gate-surnames">فتوحی<span className="dash">_</span>زارع</div>
            <div className="inv-gate-btn">
              <Music size={20} strokeWidth={1.6} />
              برای دیدن دعوت‌نامه لمس کنید
            </div>
            <div className="inv-gate-hint">با صدا پخش می‌شود</div>
          </div>
        )}

        <button
          type="button"
          className="inv-sound"
          ref={setEl("sound")}
          onClick={ev => {
            ev.stopPropagation();
            toggleSound();
          }}
          aria-label={muted ? "روشن کردن صدا" : "قطع صدا"}
        >
          {muted ? <VolumeX size={20} strokeWidth={1.6} /> : <Music size={20} strokeWidth={1.6} />}
        </button>

        <div className={`inv-replay ${mode === "ended" ? "is-on" : ""}`}>
          <button type="button" className="inv-replay-btn" onClick={replay} aria-label="پخش دوباره">
            <RotateCcw size={34} strokeWidth={1.5} />
          </button>
          <div className="inv-replay-label">پخش دوباره</div>
        </div>

        <audio
          ref={audioRef}
          src={musicUrl}
          preload="auto"
          playsInline
        />
      </div>
    </div>
  );
}
