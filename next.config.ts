import type { NextConfig } from "next";

export default {
  agentRules: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
    // Tanpa ini browser menanyakan ulang setiap model, tekstur, dan foto di tiap halaman.
    { source: "/:file(mark.svg|logo.svg|logo-light.svg)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    { source: "/:dir(models|textures|thumbs|photos|packs)/:file", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
  ],
} satisfies NextConfig;
