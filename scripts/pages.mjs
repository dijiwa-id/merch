// Membuka semua halaman di browser, layar lebar dan HP, lalu melaporkan galat, tautan mati, gambar rusak, dan tampilan melebar.
//   ADMIN_PASSWORD=... node scripts/pages.mjs [http://localhost:3000]     CHROMIUM boleh menunjuk ke berkas browser. Membuat satu akun dan pesanan uji.
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
let ctx = await browser.newContext({ reducedMotion: "reduce" });
const api = async (path, method, data) => { const r = await ctx.request.fetch(`${base}/api/v1/${path}`, { method, data }); if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`); return r.json(); };
const brief = { segment: "UMKM", budget: 15_000_000, qty: 200, targetDate: new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10) };

const open = ["/login", "/signup", "/onboarding", "/ops/login", "/ops/activate?token=x", "/tidak-ada"];
const problems = [], links = new Set();
async function visit(path, width, expected = 200) {
  const page = await ctx.newPage(), say = (m) => problems.push(`${width} ${path}: ${m}`);
  await page.setViewportSize({ width, height: 850 });
  page.on("pageerror", (e) => say(`galat ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/status of 404/.test(m.text()) && say(`konsol ${m.text().slice(0, 200)}`));
  page.on("response", (r) => r.status() >= 400 && r.url() !== base + path && say(`${r.status()} ${r.url()}`));
  try {
    const res = await page.goto(base + path, { waitUntil: "load", timeout: 40_000 });
    if (res.status() !== expected) say(`status ${res.status()}`);
    await page.waitForTimeout(400);
    const seen = await page.evaluate(async () => {
      const imgs = [...document.images];
      for (const i of imgs) i.loading = "eager";
      await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
      const name = (e) => (e.textContent.trim() || e.getAttribute("aria-label") || e.title || [...e.querySelectorAll("img")].map((i) => i.alt).join("")).trim();
      return {
        overlap: [...document.querySelectorAll("header")].flatMap((h) => {
          const boxes = [...h.querySelectorAll("a,button")].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width);
          return boxes.flatMap(([a, p], i) => boxes.slice(i + 1).filter(([b, q]) => !a.contains(b) && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1).map(([b]) => `${a.getAttribute("aria-label") || a.textContent} x ${b.textContent}`));
        }),
        wide: document.documentElement.scrollWidth - innerWidth,
        broken: imgs.filter((i) => !i.naturalWidth).map((i) => i.src), noalt: imgs.filter((i) => !i.hasAttribute("alt")).map((i) => i.src),
        unnamed: [...document.querySelectorAll("a[href],button")].filter((e) => !name(e)).map((e) => e.outerHTML.slice(0, 120)),
        unlabelled: [...document.querySelectorAll("input:not([type=hidden]),select,textarea")].filter((e) => !e.labels?.length && !e.getAttribute("aria-label")).map((e) => e.outerHTML.slice(0, 120)),
        h1: document.querySelectorAll("h1").length, links: [...document.querySelectorAll("a[href]")].map((a) => a.href),
      };
    });
    if (seen.wide > 0) say(`melebar ${seen.wide}px`);
    if (seen.h1 !== 1) say(`${seen.h1} h1`);
    for (const k of ["overlap", "broken", "noalt", "unnamed", "unlabelled"]) if (seen[k].length) say(`${k} ${seen[k].slice(0, 3).join(" | ")}`);
    for (const l of seen.links) if (l.startsWith(base)) links.add(l.split("#")[0]);
  } catch (e) { say(e.message.split("\n")[0]); }
  await page.close();
}
async function all(list, workers = 4) {
  const queue = list.flatMap((p) => [[p, 1280], [p, 360]]);
  await Promise.all(Array.from({ length: workers }, async () => { for (let j; (j = queue.shift()); ) await visit(j[0], j[1], j[0] === "/tidak-ada" ? 404 : 200); }));
}

await all(open);
await api("profile", "PUT", { name: "Uji Halaman", phone: "081234567890", email: `halaman${Date.now()}@contoh.id`, password: "rahasia-123", company: "", address: "Jl. Contoh No. 1, Bandung", consent: "yes", terms: "yes" });
const tier = (await api("budget/allocate", "POST", brief)).tiers[0];
const { id } = await api("orders", "POST", { ...brief, mood: "luxury", main: "Kopi Uji", sub: "2027", packaging: tier.packaging.code, skus: tier.items.map((i) => i.sku.code) });
const plain = ["/catalog", "/segments/wedding", "/segments/corporate", "/segments/umkm", "/terms", "/order-guide", "/orders", `/orders/${id}`, "/brand-kits", "/finance", "/account"];
await all(plain);
await all(["/", `/studio/canvas/${id}`, `/studio/proof/${id}`], 1); // 3D: satu per satu
const dead = [], check = async () => { dead.push(...(await Promise.all([...links].map(async (l) => { const r = await ctx.request.get(l); return r.status() >= 400 && `tautan ${r.status()} ${l}`; })))); links.clear(); };
await check();
// Tim memakai sesi browser sendiri: satu browser hanya punya satu peran.
ctx = await browser.newContext({ reducedMotion: "reduce" });
await api("ops/login", "POST", { password: process.env.ADMIN_PASSWORD || process.env.OPS_PASSWORD });
const ops = ["/ops/overview", "/ops/overview/finance", "/ops/overview/operations", "/ops/board", "/ops/board/orders", "/ops/board?task=new", "/ops/team", "/ops/team/roles", "/ops/team/activity", "/ops/account", "/ops/finance", "/ops/finance/laba-rugi", "/ops/finance/neraca", "/ops/finance/arus-kas", "/ops/finance/laba-pesanan", "/ops/finance/pajak", "/ops/settings/tax", "/ops/finance/jurnal?p=year", "/ops/orders", "/ops/queue", "/ops/preflight", "/ops/qc-dispatch", "/ops/inventory", "/ops/inventory/new", "/ops/inventory?state=deleted", "/ops/customers", "/ops/content", "/ops/content/legal", "/ops/content/guide", "/ops/content/gallery", "/ops/content/layout", "/ops/testimonials", "/ops/services", "/ops/settings"];
await all(ops);
await check();
problems.push(...dead.filter(Boolean));
await browser.close();
console.log(JSON.stringify({ halaman: open.length + plain.length + ops.length + 3, tautan: dead.length, masalah: [...new Set(problems)] }, null, 1));
process.exitCode = problems.length ? 1 : 0;
