// Paket hero sebagai gambar diam. Pakai: node scripts/3d/pack-shots.mjs --out <dir> [--size 900] [--focus kode] [--yaw langkah] [--app http://localhost:3000, untuk huruf aslinya] [WEDDING CORPORATE UMKM]
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const ROOT = new URL("../../", import.meta.url).pathname, opt = { out: "public/packs", size: 900, bg: "#F4F1EA", focus: "", yaw: 0, app: "" }, only = [];
for (let i = 2, a = process.argv; i < a.length; i++) a[i].startsWith("--") ? (opt[a[i].slice(2)] = a[++i]) : only.push(a[i]);
const js = (await build({ stdin: { contents: `export { createViewer } from "./src/lib/viewer.ts"; export { packParts } from "./src/lib/packstage.ts"; export { DEFAULTS } from "./src/lib/content.ts";`, resolveDir: ROOT, loader: "ts" }, bundle: true, write: false, format: "esm" })).outputFiles[0].text;
const { skus } = JSON.parse(await readFile(`${ROOT}db/seed.json`, "utf8"));
const home = opt.app ? await (await fetch(opt.app)).text() : "";
const head = `<!doctype html><html>${(home.match(/<link[^>]*rel="stylesheet"[^>]*>/g) ?? []).join("")}<body class="${home.match(/<body[^>]*class="([^"]*)"/)?.[1] ?? ""}" style="margin:0"></body>`;
const types = { js: "text/javascript", jpg: "image/jpeg", glb: "model/gltf-binary" };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  try {
    if (path === "/") return res.setHeader("content-type", "text/html").end(head);
    if (path.startsWith("/_next/") && opt.app) { const f = await fetch(opt.app + path); return res.setHeader("content-type", f.headers.get("content-type")).end(Buffer.from(await f.arrayBuffer())); }
    res.setHeader("content-type", types[path.split(".").pop()] ?? "text/plain").end(path === "/viewer.js" ? js : /^\/(models|textures)\/[\w.]+$/.test(path) ? await readFile(`${ROOT}public${path}`) : "");
  } catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
await mkdir(opt.out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
await Promise.all((only.length ? only : ["WEDDING", "CORPORATE", "UMKM"]).map(async (segment) => {
  const page = await browser.newPage({ viewport: { width: +opt.size, height: +opt.size } });
  page.on("console", (m) => ["error"].includes(m.type()) && console.log(segment, m.text().slice(0, 300)));
  page.on("pageerror", (e) => console.log(segment, e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const data = await page.evaluate(async ({ segment, opt, skus }) => {
    const { createViewer, packParts, DEFAULTS } = await import("/viewer.js");
    const canvas = document.body.appendChild(document.createElement("canvas"));
    canvas.style.cssText = `width:${opt.size}px;height:${opt.size}px;display:block`;
    const v = createViewer(canvas);
    const items = skus.map((s) => ({ sku: { ...s, model: s.code, surface: s.surface ?? null }, technique: s.techniques[0].code }));
    await v.compose(await packParts(segment, items, DEFAULTS.hero[segment]));
    if (opt.focus) v.focusPart(opt.focus);
    for (let i = 0; i < Math.abs(+opt.yaw); i++) canvas.dispatchEvent(new KeyboardEvent("keydown", { key: +opt.yaw > 0 ? "ArrowLeft" : "ArrowRight" }));
    const img = await createImageBitmap(await v.snapshot()), out = document.createElement("canvas"), g = out.getContext("2d");
    out.width = out.height = +opt.size;
    g.fillStyle = opt.bg; g.fillRect(0, 0, out.width, out.height); g.drawImage(img, 0, 0, out.width, out.height);
    return out.toDataURL("image/webp", 0.86);
  }, { segment, opt, skus });
  await writeFile(`${opt.out}/${segment.toLowerCase()}.webp`, Buffer.from(data.split(",")[1], "base64"));
}));
await browser.close();
server.close();
