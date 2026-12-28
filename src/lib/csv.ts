/** Sel yang diawali = + - @ dijalankan Excel sebagai rumus, padahal isinya bisa berasal dari luar. */
const cell = (v: string | number) => (typeof v === "number" ? String(v).replace(".", ",") : `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`);
export const csv = (name: string, rows: (string | number)[][]) => new Response(`\uFEFF${rows.map((r) => r.map(cell).join(";")).join("\r\n")}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"`, "Cache-Control": "no-store" } });
