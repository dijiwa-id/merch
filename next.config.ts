import type { NextConfig } from "next";

// Skrip sebaris masih diizinkan karena Next menyisipkan data halaman lewat skrip sebaris; sumber dari luar situs ditolak. WebAssembly dipakai pembuka model 3D.
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src https://www.google.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

export default {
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
    // Tanpa ini browser menanyakan ulang setiap model, tekstur, dan foto di tiap halaman.
    { source: "/:file(mark.svg|logo.svg|logo-light.svg)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    { source: "/:dir(models|textures|thumbs|photos|packs)/:file", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
  ],
} satisfies NextConfig;
