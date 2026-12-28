"use client";
import { useEffect, useRef, type RefObject } from "react";
import { pattern } from "@/lib/artwork";

const GAP = 9; // jarak antartitik, px CSS
const FRAG = `precision highp float;
uniform sampler2D tex; uniform vec2 size, grid, stage, pointer; uniform float dpr, time, reveal, heat; uniform vec3 tint;
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  vec2 away = p - pointer;
  p -= normalize(away + .001) * 14. * heat * exp(-dot(away, away) / 9000.);
  vec2 cell = floor(p / ${GAP}.), c = (cell + .5) * ${GAP}.;
  vec3 t = texture2D(tex, (cell + .5) / grid).rgb;
  float far = distance(c, stage) / length(size), front = reveal * 1.25;
  float motif = mix(t.g, t.r, smoothstep(front, front - .12, far));
  float edge = smoothstep(.09, 0., abs(far - front + .06)) * (1. - reveal);
  float wave = .5 + .5 * sin(far * 16. - time * .7);
  float spot = heat * exp(-dot(c - pointer, c - pointer) / 38000.);
  float light = clamp(.05 + motif * (.16 + .14 * wave + .85 * spot + .5 * edge) + t.b * (.42 + .22 * wave) * smoothstep(0., .5, reveal + step(.001, t.g)) + .12 * edge, 0., 1.);
  float r = ${GAP}. * mix(.09, .44, light);
  float a = smoothstep(r + .6 / dpr, r - .6 / dpr, distance(p, c)) * mix(.16, .8, light);
  gl_FragColor = vec4(mix(tint, vec3(.918, .89, .835), .45 + .55 * light) * a, a);
}`;

export type Motif = "melati" | "deco" | "kawung" | "none";
/** Motif cetak bunga terlalu rinci untuk titik sebesar ini, jadi Pernikahan memakai melati berkelopak penuh. */
function melati(c: CanvasRenderingContext2D, w: number, h: number) {
  const s = 250;
  c.fillStyle = "#a8a8a8";
  for (let row = 0, y = s * 0.3; y < h + s; y += s * 0.8, row++) for (let x = row % 2 ? 0 : s / 2; x < w + s; x += s) {
    c.save(); c.translate(x, y); c.rotate(row * 0.5 + x);
    for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, -s * 0.09); c.quadraticCurveTo(s * 0.15, -s * 0.24, 0, -s * 0.42); c.quadraticCurveTo(-s * 0.15, -s * 0.24, 0, -s * 0.09); c.fill(); }
    c.beginPath(); c.arc(0, 0, s * 0.045, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

/** Medan titik di latar hero: teratai dijiwa di belakang produk, motif segmen terbuka di sekitar kursor. Hiasan saja; tanpa WebGL latar polos tetap tampil. */
export function DotField({ motif, tint, stage }: { motif: Motif; tint: string; stage: RefObject<HTMLElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const change = useRef<((motif: Motif, tint: string) => void) | null>(null);

  useEffect(() => {
    const el = canvas.current!, host = el.parentElement!;
    const gl = el.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }"], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return console.error("DotField", gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "a"); gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const at = { size: u("size"), grid: u("grid"), stage: u("stage"), pointer: u("pointer"), dpr: u("dpr"), time: u("time"), reveal: u("reveal"), heat: u("heat"), tint: u("tint") };

    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const mark = new Image();
    let now: Motif = "none", before: Motif = "none", began = 0, frame = 0, visible = true, w = 0, h = 0, moved = -1e9, x = 0, y = 0, tx = 0, ty = 0, heat = 0, cx = 0, cy = 0, hue: number[] | null = null, goal = [0, 0, 0];

    /** Satu texel per titik: R motif sekarang, G motif sebelumnya, B teratai logo. */
    const paint = () => {
      const box = host.getBoundingClientRect(), s = stage.current?.getBoundingClientRect();
      if (!box.width) return;
      w = box.width; h = box.height;
      cx = s ? s.left - box.left + s.width / 2 : w / 2; cy = s ? s.top - box.top + s.height / 2 : h / 2;
      const dpr = Math.min(devicePixelRatio, 2), cols = Math.ceil(w / GAP), rows = Math.ceil(h / GAP);
      el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
      const layer = (draw: (c: CanvasRenderingContext2D) => void) => {
        const c = Object.assign(document.createElement("canvas"), { width: cols, height: rows }).getContext("2d", { willReadFrequently: true })!;
        c.scale(1 / GAP, 1 / GAP); draw(c);
        return c.getImageData(0, 0, cols, rows).data;
      };
      const field = (m: Motif) => layer((c) => (m === "melati" ? melati(c, w, h) : pattern(c, { pattern: m, ink: "#000000", layout: "center" }, { x: -210, y: -210, w: w + 420, h: h + 420 }, 210, "#a8a8a8", false)));
      const a = field(now), b = field(before), logo = layer((c) => {
        if (!mark.naturalWidth) return;
        const d = Math.min(w * 0.9, h * 0.86, 760);
        c.beginPath(); c.rect(cx - d / 2, cy - d / 2, d, d); c.clip();
        c.drawImage(mark, cx - d / 2, cy - d / 2, (d * 3461) / 760, d);
      });
      const px = new Uint8Array(cols * rows * 4);
      for (let i = 0; i < px.length; i += 4) { px[i] = Math.min(255, (a[i]! * a[i + 3]!) / 170); px[i + 1] = Math.min(255, (b[i]! * b[i + 3]!) / 170); px[i + 2] = logo[i + 3]!; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.viewport(0, 0, el.width, el.height);
      gl.uniform2f(at.size, w, h); gl.uniform2f(at.grid, cols, rows); gl.uniform2f(at.stage, cx, cy); gl.uniform1f(at.dpr, dpr);
      wake();
    };
    const draw = (ms: number) => {
      frame = 0;
      const t = ms / 1000, moving = !still.matches, k = moving ? Math.min(1, (ms - began) / 2200) : 1;
      // Tanpa kursor (HP atau diam), sorotan berkelana pelan di sekitar produk.
      if (ms - moved > 4000) { tx = cx + Math.cos(t * 0.23) * w * 0.3; ty = cy + Math.sin(t * 0.31) * h * 0.3; }
      x += (tx - x) * 0.07; y += (ty - y) * 0.07; heat += ((moving ? 1 : 0) - heat) * 0.05;
      hue = hue && moving ? hue.map((v, i) => v + (goal[i]! - v) * 0.035) : goal; // seirama dengan warna latar hero
      gl.uniform3f(at.tint, hue[0]!, hue[1]!, hue[2]!);
      gl.uniform2f(at.pointer, x, y); gl.uniform1f(at.heat, heat); gl.uniform1f(at.time, moving ? t : 0); gl.uniform1f(at.reveal, 1 - (1 - k) ** 3);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (moving) wake();
    };
    const wake = () => { if (visible && !frame) frame = requestAnimationFrame(draw); };

    change.current = (next, color) => {
      if (next !== now) { before = now; now = next; began = performance.now(); }
      const n = parseInt(color.slice(1), 16);
      goal = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
      paint();
    };
    const move = (e: PointerEvent) => { if (e.pointerType === "touch") return; const b = host.getBoundingClientRect(); tx = e.clientX - b.left; ty = e.clientY - b.top; moved = performance.now(); };
    const size = new ResizeObserver(paint), seen = new IntersectionObserver(([e]) => { visible = e!.isIntersecting; wake(); });
    size.observe(host); seen.observe(host);
    if (stage.current) size.observe(stage.current);
    host.addEventListener("pointermove", move);
    still.addEventListener("change", wake);
    mark.onload = paint;
    mark.src = "/logo-light.svg";
    return () => { cancelAnimationFrame(frame); visible = false; mark.onload = null; size.disconnect(); seen.disconnect(); host.removeEventListener("pointermove", move); still.removeEventListener("change", wake); change.current = null; };
  }, [stage]);

  useEffect(() => change.current?.(motif, tint), [motif, tint]);
  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full opacity-45" />;
}
