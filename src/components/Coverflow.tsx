"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Content } from "@/lib/content";
import Link from "./Link";

const PAUSE = 4200;
const mod = (n: number, m: number) => ((n % m) + m) % m;
/** Jarak kartu dari tengah lewat jalan terpendek, supaya galeri berputar tanpa ujung. */
const offset = (i: number, at: number, n: number) => mod(i - at + n / 2, n) - n / 2;

/** Gaya satu kartu pada jarak `d` dari tengah. `open` 0 = semua kartu bertumpuk, 1 = terbentang. */
function pose(d: number, n: number, open: number) {
  const near = Math.max(-1, Math.min(1, d)), far = Math.abs(d);
  return {
    transform: `translateX(${((near * 68 + (d - near) * 32) * open).toFixed(2)}%) translateZ(${(-Math.min(far, 4) * 90 - Math.abs(near) * 130).toFixed(1)}px) rotateY(${(-near * 56 * open).toFixed(2)}deg) scale(${(1.1 - Math.abs(near) * 0.1).toFixed(3)})`,
    zIndex: 100 - Math.round(far * 10),
    // Kartu memudar sebelum melompat ke sisi seberang.
    opacity: Math.max(0, Math.min(1, (Math.min(3.6, n / 2) - far) * 2)).toFixed(3),
    veil: (Math.min(far, 3) * 0.16).toFixed(3),
    // Dibulatkan ke setengah piksel supaya browser tidak menghitung blur baru di setiap frame.
    blur: `${Math.round(Math.min(far * 5, 7) * 2) / 2}px`,
    pan: `translateX(${(near * 5).toFixed(2)}%) scale(1.12)`,
  };
}

export function Coverflow({ copy }: { copy: Content["gallery"] }) {
  const { items } = copy, n = items.length;
  const root = useRef<HTMLElement>(null), cards = useRef<(HTMLLIElement | null)[]>([]);
  const cta = useRef<HTMLAnchorElement>(null);
  // `at` mengejar `goal`; keduanya terus bertambah tanpa batas dan baru dilipat ke 0..n-1 saat dipakai.
  const m = useRef({ at: 0, goal: 0, open: 1, spread: 1, raf: 0, last: 0, calm: false, drag: null as null | { id: number; x: number; from: number; moved: boolean; vx: number; px: number; t: number } });
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(copy.autoplay && n > 1);
  const [seen, setSeen] = useState(false), [held, setHeld] = useState(false);

  const paint = () => cards.current.forEach((el, i) => {
    if (!el || i >= n) return;
    const p = pose(offset(i, m.current.at, n), n, m.current.open);
    el.style.transform = p.transform;
    el.style.zIndex = String(p.zIndex);
    el.style.opacity = p.opacity;
    el.style.visibility = p.opacity === "0.000" ? "hidden" : "visible";
    el.style.setProperty("--veil", p.veil);
    el.style.setProperty("--blur", p.blur);
    el.style.setProperty("--pan", p.pan);
  });
  const run = () => {
    const s = m.current;
    if (s.raf) return;
    s.last = 0;
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - (s.last || now - 16)) / 1000);
      s.last = now;
      if (!s.drag?.moved) s.at += (s.goal - s.at) * (s.calm ? 1 : 1 - Math.exp(-dt * 6.5));
      s.open += (s.spread - s.open) * (s.calm ? 1 : 1 - Math.exp(-dt * 3.2));
      const rest = !s.drag?.moved && Math.abs(s.goal - s.at) < 0.0005 && Math.abs(s.spread - s.open) < 0.0005;
      if (rest) { s.at = s.goal; s.open = s.spread; }
      paint();
      s.raf = rest ? 0 : requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  };
  const go = (goal: number) => { if (n < 2) return; m.current.goal = goal; setActive(mod(goal, n)); run(); };
  /** Setiap gerakan dari pengunjung menghentikan geser otomatis. */
  const pick = (goal: number) => { setPlaying(false); go(goal); };

  useEffect(() => {
    const s = m.current, el = root.current!, calm = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { s.calm = calm.matches; if (calm.matches) setPlaying(false); };
    sync();
    calm.addEventListener("change", sync);
    // Kartu bertumpuk dulu lalu terbentang saat bagian ini pertama kali terlihat.
    if (!s.calm && el.getBoundingClientRect().top > innerHeight) { s.open = s.spread = 0; paint(); }
    const io = new IntersectionObserver(([e]) => { setSeen(e!.isIntersecting); if (e!.isIntersecting) { s.spread = 1; run(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => { calm.removeEventListener("change", sync); io.disconnect(); cancelAnimationFrame(s.raf); s.raf = 0; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const next = useEffectEvent(() => { if (!document.hidden) go(m.current.goal + 1); });
  useEffect(() => {
    if (!playing || !seen || held) return;
    const id = setInterval(() => next(), PAUSE);
    return () => clearInterval(id);
  }, [playing, seen, held]);

  const width = () => (cards.current[0]?.offsetWidth ?? 400) * 0.68;
  const down = (e: React.PointerEvent) => {
    if (n < 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
    m.current.drag = { id: e.pointerId, x: e.clientX, from: m.current.at, moved: false, vx: 0, px: e.clientX, t: e.timeStamp };
  };
  const move = (e: React.PointerEvent) => {
    const d = m.current.drag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < 7) return;
      d.moved = true;
      d.from = m.current.at;
      d.x = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
      setPlaying(false);
    }
    const dt = Math.max(1, e.timeStamp - d.t);
    d.vx = d.vx * 0.6 + ((e.clientX - d.px) / dt) * 0.4;
    d.px = e.clientX;
    d.t = e.timeStamp;
    m.current.at = d.from - (e.clientX - d.x) / width();
    run();
  };
  const moved = useRef(false);
  const up = (e: React.PointerEvent) => {
    const s = m.current, d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    s.drag = null;
    moved.current = d.moved;
    if (!d.moved) return;
    const flick = e.timeStamp - d.t > 90 ? 0 : Math.max(-2, Math.min(2, (d.vx * 180) / width()));
    pick(Math.round(s.at - flick));
  };
  const key = (e: React.KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    pick(m.current.goal + by);
  };

  const now = items[Math.min(active, n - 1)]!;
  const round = "grid size-11 place-items-center rounded-full border border-sand-300 transition-colors hover:border-ink hover:bg-ink hover:text-white";
  return (
    <section ref={root} aria-roledescription="galeri geser" aria-label={copy.title} onKeyDown={key} onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)} onBlur={() => setHeld(false)}
      className="relative isolate overflow-hidden bg-white py-20 lg:py-28">
      <div className="mx-auto max-w-2xl px-5 text-center">
        <h2 className="font-serif text-5xl font-semibold leading-none text-balance">{copy.title}</h2>
        <p className="mt-4 text-sm leading-relaxed text-ink-muted">{copy.text}</p>
      </div>
      <ul onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}
        className="relative mx-auto mt-14 grid cursor-grab touch-pan-y select-none place-items-center pb-14 [perspective:1300px] active:cursor-grabbing">
        {items.map((it, i) => {
          const p = pose(offset(i, 0, n), n, 1);
          return (
            <li key={i} ref={(el) => { cards.current[i] = el; }} aria-hidden={i !== active}
              style={{ transform: p.transform, zIndex: p.zIndex, opacity: p.opacity, "--veil": p.veil, "--blur": p.blur, "--pan": p.pan } as React.CSSProperties}
              className="relative col-start-1 row-start-1 w-[min(72vw,560px,60svh)] will-change-transform">
              {/* Hanya jalan pintas mouse dan sentuh; tombol di bawah melayani papan ketik dan pembaca layar. */}
              <div onClick={() => (i === active ? cta.current?.click() : pick(m.current.goal + Math.round(offset(i, m.current.goal, n))))}
                className="relative aspect-[4/3] w-full cursor-[inherit] overflow-hidden rounded-2xl bg-sand-100 shadow-[0_24px_48px_-24px_#18181659]">
                <img src={it.image} alt={it.image_alt} loading="lazy" draggable={false} className="size-full object-cover [filter:blur(var(--blur))] [transform:var(--pan)]" />
                <span aria-hidden className="absolute inset-0 bg-white opacity-[var(--veil)]" />
              </div>
            </li>
          );
        })}
      </ul>
      <div onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)} onPointerLeave={() => setHeld(false)} className="relative mx-auto flex max-w-xl flex-col items-center px-5 text-center">
        <div aria-live={playing ? "off" : "polite"} className="min-h-24">
          <div key={active} className="animate-rise"><h3 className="font-serif text-3xl font-semibold leading-tight">{now.title}</h3>{now.text && <p className="mt-2 text-sm leading-relaxed text-ink-muted">{now.text}</p>}</div>
        </div>
        {n > 1 && <div className="mt-5 flex items-center gap-3">
          <button type="button" className={round} aria-label="Foto sebelumnya" onClick={() => pick(m.current.goal - 1)}>←</button>
          <span className="min-w-16 font-mono text-sm tabular-nums text-ink-muted">{active + 1} / {n}</span>
          <button type="button" className={round} aria-label="Foto berikutnya" onClick={() => pick(m.current.goal + 1)}>→</button>
          {copy.autoplay && <button type="button" className={round} aria-label={playing ? "Hentikan geser otomatis" : "Putar otomatis"} onClick={() => setPlaying(!playing)}>
            <svg viewBox="0 0 16 16" className="size-4 fill-current" aria-hidden><path d={playing ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 3l8 5-8 5z"} /></svg>
          </button>}
        </div>}
        <Link ref={cta} href={now.href} className="btn mt-8 !px-7">{copy.button}</Link>
      </div>
    </section>
  );
}
