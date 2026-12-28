// Render public/thumbs/<key>.webp with the real viewer.
// Usage: node scripts/3d/thumbs.mjs [--out dir] [--view front] [--size 800] [--yaw 0] [--technique T] [--color hex] [key ...]
// CHROMIUM may point at a browser binary.
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const SHOTS = {
  tumbler: ["#1F2A3C", "LASER_ENGRAVE", 160, 120, 68],
  mug: ["#EFECE6", "UV_PRINT", 80, 80],
  coaster: ["#EFECE6", "LASER_ENGRAVE", 90, 90],
  tote: ["#E9DFC9", "DTF", 280, 300],
  hardbox: ["#1F2A3C", "UV_PRINT", 200, 140],
  notebook: ["#5C6B5B", "UV_PRINT", 130, 190],
  lanyard: ["#EFECE6", "UV_PRINT", 80, 120],
  card: ["#1A1A1D", "UV_PRINT", 86, 54],
  clicker: ["#EFECE6", "LASER_ENGRAVE", 36, 36],
  tee: ["#223042", "DTF", 280, 350],
  cap: ["#223042", "EMBROIDERY", 110, 50],
  pouch: ["#EFECE6", "UV_PRINT", 120, 60],
  keychain: ["#EFECE6", "UV_PRINT", 50, 50],
  neckpillow: ["#223042", "EMBROIDERY", 90, 50],
  elephant: ["#B4634A", "LASER_ENGRAVE", 80, 30],
  bottle: ["#EFECE6", "LASER_ENGRAVE", 100, 100, 72],
  candle: ["#EFECE6", "UV_PRINT", 70, 55],
  diffuser: ["#EFECE6", "UV_PRINT", 56, 44],
  serut: ["#E9DFC9", "DTF", 90, 90],
  towel: ["#D9CFBF", "EMBROIDERY", 100, 45],
  sajadah: ["#5C6B5B", "UV_PRINT", 130, 65],
  board: ["#EFECE6", "LASER_ENGRAVE", 120, 120],
  wallet: ["#8A4B2A", "UV_PRINT", 60, 32],
  fan: ["#EFECE6", "DTF", 110, 55],
  mirror: ["#EFECE6", "LASER_ENGRAVE", 44, 44],
  stand: ["#EFECE6", "LASER_ENGRAVE", 56, 56],
  vanity: ["#223042", "EMBROIDERY", 120, 60],
  pen: ["#C9A892", "UV_PRINT", 52, 13],
  usb: ["#EFECE6", "LASER_ENGRAVE", 46, 15],
  strap: ["#B98A66", "UV_PRINT", 56, 16],
  woodtag: ["#EFECE6", "LASER_ENGRAVE", 36, 36],
  greeting: ["#F3ECDF", "UV_PRINT", 130, 90],
  jar: ["#EFECE6", "UV_PRINT", 46, 36],
  cup: ["#EDE4D6", "UV_PRINT", 54, 38],
  coffeebag: ["#D3B48E", "UV_PRINT", 85, 95],
  soap: ["#EFE6D6", "UV_PRINT", 46, 46],
  stamp: ["#EFECE6", "LASER_ENGRAVE", 44, 44],
  slice: ["#EFECE6", "LASER_ENGRAVE", 64, 64],
  mailer: ["#CFAF88", "UV_PRINT", 180, 120],
  crystal: ["#EFECE6", "LASER_ENGRAVE", 40, 40],
  deskpad: ["#9FA692", "UV_PRINT", 160, 110],
  idholder: ["#A9B0B8", "UV_PRINT", 58, 58],
  napkin: ["#E6D3C8", "EMBROIDERY", 100, 70],
  polo: ["#B7C3B4", "EMBROIDERY", 80, 60],
  pin: ["#EFECE6", "LASER_ENGRAVE", 36, 36],
  hangtag: ["#D3B48E", "UV_PRINT", 44, 60],
  photoframe: ["#EFECE6", "LASER_ENGRAVE", 74, 50],
  tray: ["#EFECE6", "LASER_ENGRAVE", 100, 60],
};
const opt = { out: `${ROOT}public/thumbs`, view: "hero", size: "800", yaw: "0" };
const keys = [];
for (let i = 2, a = process.argv; i < a.length; i++) a[i].startsWith("--") ? (opt[a[i].slice(2)] = a[++i]) : keys.push(a[i]);

const js = (await build({
  stdin: { contents: `export * from "./src/lib/viewer.ts"`, resolveDir: ROOT, loader: "ts" },
  bundle: true, write: false, format: "esm", define: { "process.env.ASSET_VERSION": '""' },
})).outputFiles[0].text;
const logo = await readFile(`${ROOT}public/logo.svg`, "utf8");
const types = { js: "text/javascript", jpg: "image/jpeg", glb: "model/gltf-binary" };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  try {
    if (path === "/favicon.ico") return res.writeHead(204).end();
    if (path === "/") return res.setHeader("content-type", "text/html").end("<!doctype html><body style='margin:0;background:#F4F1EA'></body>");
    const body = path === "/viewer.js" ? js : /^\/(models|textures)\/[\w.]+$/.test(path) ? await readFile(`${ROOT}public${path}`) : null;
    if (!body) return res.writeHead(404).end();
    res.setHeader("content-type", types[path.split(".").pop()]).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const url = `http://127.0.0.1:${server.address().port}/`;
await mkdir(opt.out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const queue = keys.length ? keys : Object.keys(SHOTS);
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let key; (key = queue.shift()); ) {
    const page = await browser.newPage({ viewport: { width: +opt.size, height: +opt.size } });
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|swiftshader|GL Driver/i.test(m.text()) && console.log(key, m.text().slice(0, 300)));
    page.on("pageerror", (e) => console.log(key, e.message));
    await page.goto(url);
    const [color, technique, w, h, fit = 130] = SHOTS[key]; // fit: widest logo that stays on the visible front, in mm
    const data = await page.evaluate(async ({ key, color, technique, w, h, fit, opt, logo }) => {
      const { createViewer } = await import("/viewer.js");
      const canvas = document.body.appendChild(document.createElement("canvas"));
      canvas.style.cssText = `width:${opt.size}px;height:${opt.size}px;display:block`;
      const v = createViewer(canvas);
      v.setColor(opt.color ?? color);
      v.setArtwork(sample(w, h, opt.color ?? color), opt.technique ?? technique);
      v.setView(opt.view);
      await v.load(key);
      for (let i = 0; i < Math.abs(+opt.yaw); i++) canvas.dispatchEvent(new KeyboardEvent("keydown", { key: +opt.yaw > 0 ? "ArrowLeft" : "ArrowRight" }));
      const blob = await v.snapshot();
      const img = await createImageBitmap(blob);
      const out = document.createElement("canvas");
      out.width = out.height = +opt.size;
      const g = out.getContext("2d");
      g.fillStyle = "#F4F1EA";
      g.fillRect(0, 0, out.width, out.height);
      g.drawImage(img, 0, 0, out.width, out.height);
      return out.toDataURL("image/webp", 0.86);

      // The dijiwa.merch logo: side by side on wide areas, stacked on the others.
      function sample(w, h, base) {
        const s = 1200 / Math.max(w, h);
        const c = document.createElement("canvas");
        [c.width, c.height] = [w * s, h * s];
        const g = c.getContext("2d");
        g.scale(s, s);
        const light = parseInt(base.slice(1, 3), 16) > 150 || ["keychain", "coaster", "clicker", "sajadah", "strap", "deskpad"].includes(key);
        g.fillStyle = light ? "#2B2A27" : "#E4C98A";
        const wide = w / h > 1.5;
        const m = Math.min(h, fit, wide ? w * 0.52 : w);
        const holder = document.body.appendChild(document.createElement("div"));
        holder.innerHTML = logo;
        // Draw one logo path centred on (cx, cy) at the given width.
        const put = (id, cx, cy, width) => {
          const p = holder.querySelector(`#${id}`), b = p.getBBox(), k = width / b.width;
          g.save();
          g.translate(cx, cy);
          g.scale(k, k);
          g.translate(-b.x - b.width / 2, -b.y - b.height / 2);
          g.fill(new Path2D(p.getAttribute("d")), "evenodd");
          g.restore();
        };
        if (wide) { put("mark", w * 0.23, h / 2, m * 0.5); put("word", w * 0.63, h / 2, w * 0.5); }
        else { put("mark", w / 2, h * 0.4, m * 0.46); put("word", w / 2, h * 0.4 + m * 0.34, m * 0.72); }
        holder.remove();
        return c;
      }
    }, { key, color, technique, w, h, fit, opt, logo });
    await writeFile(`${opt.out}/${key}.webp`, Buffer.from(data.split(",")[1], "base64"));
    await page.close();
  }
}));
await browser.close();
server.close();
