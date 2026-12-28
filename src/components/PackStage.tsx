"use client";
import { useEffect, useRef, useState } from "react";
import { PACKAGES } from "@/lib/packages";
import { packParts } from "@/lib/packstage";
import type { Segment } from "@/lib/types";
import type { Viewer } from "@/lib/viewer";
import { Loader } from "./Loader";
import type { TierView } from "./useAllocation";

const OUT = 560;
/** Kotak paket terbuka berisi produk dari katalog. `items` null = isi paket sedang dihitung server. */
export function PackStage({ segment, items, failed, focus, dir = 1, onReady, className = "" }: { /** Arah geser saat paket berganti: 1 = maju ke kiri. */ dir?: 1 | -1; onReady?: (s: Segment) => void; segment: Segment; items: TierView["items"] | null; failed: boolean; focus: string | null; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [slide, setSlide] = useState({ x: 0, jump: false });
  const shown = useRef(segment), cleared = useRef<Promise<void>>(undefined), done = useRef(onReady);
  done.current = onReady;
  /** Nomor viewer yang sedang hidup, 0 selama belum ada: viewer pengganti memuat ulang isinya. */
  const [alive, setAlive] = useState(0), [round, setRound] = useState(0);
  const name = PACKAGES[segment].name;
  // Menggeser slider mengirim daftar baru dengan isi yang sama; adegan hanya disusun ulang kalau isinya memang berubah.
  const scene = items && JSON.stringify([segment, items.map((i) => [i.sku.code, i.sku.model, i.sku.model_file, i.technique])]);

  useEffect(() => {
    let gone = false;
    import("@/lib/viewer").then(({ createViewer }) => {
      if (gone) return;
      viewer.current = createViewer(canvas.current!);
      // HP sering mengambil kembali memori grafis saat pindah aplikasi; begitu kembali, panggung disusun ulang.
      canvas.current!.addEventListener("webglcontextrestored", () => { if (!gone) setRound((n) => n + 1); }, { once: true });
      setAlive(round + 1);
    }).catch((e) => { console.error(e); if (!gone) setState("failed"); });
    return () => { gone = true; setAlive(0); viewer.current?.dispose(); viewer.current = null; };
  }, [round]);

  // Paket lama bergeser keluar dulu; isinya baru diganti setelah tidak terlihat.
  useEffect(() => {
    if (shown.current === segment) return;
    shown.current = segment;
    setState("loading");
    setSlide({ x: -dir, jump: false });
    cleared.current = new Promise((r) => setTimeout(r, OUT));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segment]);

  useEffect(() => {
    if (!alive) return;
    setState("loading");
    if (!items) return;
    let stale = false;
    packParts(segment, items).then((parts) => {
      if (stale || !viewer.current) return;
      return viewer.current.compose(parts, cleared.current).then(() => {
        if (stale || !viewer.current) return;
        viewer.current.setAutoRotate(true);
        // Pindah ke sisi masuk tanpa animasi, lalu bergeser ke tengah di frame berikutnya.
        setSlide((s) => ({ x: -s.x, jump: true }));
        requestAnimationFrame(() => requestAnimationFrame(() => { if (stale) return; setSlide({ x: 0, jump: false }); setState("ready"); done.current?.(segment); }));
      });
    }).catch((e) => { console.error(e); if (!stale) setState("failed"); });
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alive, scene]);

  const target = items?.find((i) => i.sku.code === focus)?.sku.model ?? null, touched = useRef(false);
  useEffect(() => {
    if (state !== "ready" || (!target && !touched.current)) return;
    touched.current = !!target;
    viewer.current?.focusPart(target);
    if (!target) viewer.current?.setAutoRotate(true);
  }, [state, target]);

  const broken = state === "failed" || (failed && !items);
  return (
    <div className={`relative ${className}`}>
      <canvas key={round} style={{ transform: `translateX(${slide.x * 9}%) scale(${slide.x ? 0.95 : 1})`, transitionDuration: slide.jump ? "0s" : slide.x ? `${OUT}ms` : "1100ms" }} ref={canvas} tabIndex={0} role="img" aria-label={`${name} 3D${items ? `: ${items.map((i) => i.sku.name).join(", ")}` : ""}. Geser atau tekan tombol panah untuk memutar.`}
        className={`block size-full cursor-grab touch-pan-y [mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)] transition-[transform,opacity] ease-[cubic-bezier(.22,.8,.24,1)] active:cursor-grabbing ${state === "ready" ? "opacity-100" : "opacity-0"}`} />
      {broken ? <img src={`/packs/${segment.toLowerCase()}.webp`} alt={name} className="absolute inset-0 m-auto max-h-[80%] max-w-[88%] rounded-3xl object-contain" />
        : state === "loading" && <div key={segment} className="pointer-events-none absolute inset-0 grid animate-late" style={{ animationDelay: slide.x ? "1.4s" : undefined }}><Loader><span className="opacity-70">Menyiapkan {name.toLowerCase()}…</span></Loader></div>}
    </div>
  );
}
