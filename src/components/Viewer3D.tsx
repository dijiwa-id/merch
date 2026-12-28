"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { drawArtwork, loadFonts, loadLogo } from "@/lib/artwork";
import { thumbOf, type Design, type PublicSku, type Technique } from "@/lib/types";
import type { Viewer } from "@/lib/viewer";
import { Loader } from "./Loader";

export type ViewerHandle = { snapshot(): Promise<Blob> };
type Props = { sku: Pick<PublicSku, "model" | "model_file" | "image" | "name" | "print_area_spec" | "surface">; design: Design; technique: Technique; view?: "front" | "hero" | "close"; spin?: boolean; className?: string; ref?: Ref<ViewerHandle>; onReady?: (ok: boolean) => void };

export function Viewer3D({ sku, design, technique, view = "hero", spin = false, className = "", ref, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const art = useRef<HTMLCanvasElement | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  /** Nomor viewer yang sedang hidup, 0 selama belum ada: viewer pengganti memuat ulang isinya. */
  const [alive, setAlive] = useState(0), [round, setRound] = useState(0);
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    let gone = false;
    import("@/lib/viewer").then(({ createViewer }) => {
      if (gone) return;
      viewer.current = createViewer(canvas.current!);
      // HP sering mengambil kembali memori grafis saat pindah aplikasi; begitu kembali, panggung disusun ulang.
      canvas.current!.addEventListener("webglcontextrestored", () => { if (!gone) setRound((n) => n + 1); }, { once: true });
      setAlive(round + 1);
    }).catch((e) => { console.error(e); if (!gone) { setState("failed"); ready.current?.(false); } });
    return () => { gone = true; setAlive(0); viewer.current?.dispose(); viewer.current = null; };
  }, [round]);

  useEffect(() => {
    if (!alive) return;
    let stale = false;
    setState("loading");
    viewer.current!.load(sku.model, sku.model_file).then(
      () => { if (!stale) { setState("ready"); ready.current?.(true); } },
      (e) => { console.error(e); if (!stale) { setState("failed"); ready.current?.(false); } });
    return () => { stale = true; };
  }, [alive, sku.model, sku.model_file]);

  useEffect(() => {
    if (!alive) return;
    let stale = false;
    (async () => {
      const logo = await Promise.all([loadLogo(design).catch(() => null), loadFonts(design)]).then(([l]) => l);
      if (stale || !viewer.current) return;
      const area = sku.print_area_spec;
      art.current ??= document.createElement("canvas");
      drawArtwork(art.current, design, area, { pxPerMm: 1536 / Math.max(area.width_mm, area.height_mm), technique, surface: sku.surface, logo });
      viewer.current.setColor(design.productColor);
      viewer.current.setArtwork(art.current, technique);
    })();
    return () => { stale = true; };
  }, [alive, design, technique, sku]);

  useEffect(() => { if (alive) viewer.current!.setView(view); }, [alive, view, sku.model, sku.model_file]);
  useEffect(() => { if (alive) viewer.current!.setAutoRotate(spin); }, [alive, spin]);
  useImperativeHandle(ref, () => ({ snapshot: () => viewer.current!.snapshot() }), []);

  return (
    <div className={`relative ${className}`}>
      <canvas key={round} ref={canvas} tabIndex={0} role="img" aria-label={`Model 3D ${sku.name} dengan desain Anda. Geser atau tekan tombol panah untuk memutar.`}
        className={`block size-full cursor-grab touch-pan-y transition-opacity duration-500 active:cursor-grabbing ${state === "ready" ? "opacity-100" : "opacity-0"}`} />
      {state === "loading" && <Loader className="pointer-events-none absolute inset-0"><span className="opacity-70">Menyiapkan model 3D…</span></Loader>}
      {state === "failed" && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center">
          <div>
            <img src={thumbOf(sku)} alt="" className="mx-auto max-h-56 rounded-2xl" />
            <p className="mt-3 text-sm">Model 3D tidak bisa dimuat di perangkat ini. Desain tetap bisa diedit dan dicetak.</p>
          </div>
        </div>
      )}
    </div>
  );
}
