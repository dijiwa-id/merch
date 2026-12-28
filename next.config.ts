import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import type { NextConfig } from "next";

// Skrip sebaris masih diizinkan karena Next menyisipkan data halaman lewat skrip sebaris; sumber dari luar situs ditolak. WebAssembly dipakai pembuka model 3D.
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src https://www.google.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

// Saat mengembangkan, model sering dibangun ulang: tanpa versi, browser selalu mengecek ke server.
const hash = createHash("sha256");
for (const dir of ["models", "textures", "thumbs"]) if (existsSync(`public/${dir}`)) for (const f of readdirSync(`public/${dir}`).sort()) hash.update(f).update(readFileSync(`public/${dir}/${f}`));
const ASSET_VERSION = process.env.NODE_ENV === "production" ? hash.digest("hex").slice(0, 10) : "";

export default {
  env: { ASSET_VERSION },
  poweredByHeader: false,
  agentRules: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        // Mode pengembangan memakai eval, jadi aturan ini hanya untuk produksi.
        ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: csp }] : []),
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
    // Tanpa versi di alamatnya, model dan gambar selalu dicek ke server (304 bila sama), supaya perbaikan langsung terlihat pengunjung.
    { source: "/:file(mark.svg|logo.svg|logo-light.svg)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    { source: "/:dir(models|textures|thumbs|photos|packs)/:file", headers: [{ key: "Cache-Control", value: "public, no-cache" }] },
    { source: "/:dir(models|textures|thumbs)/:file", has: [{ type: "query", key: "v", value: ASSET_VERSION || "-" }], headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
  ],
} satisfies NextConfig;
