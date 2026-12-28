import { waktu, type Receipt as Data } from "@/lib/types";

/** Bukti penerimaan dari pelanggan. Fotonya bisa memuat rumah penerima, jadi hanya untuk pemesan dan tim. */
export const Receipt = ({ r }: { r: Data }) => (
  <section className="card space-y-3 p-5 text-sm">
    <h2 className="font-serif text-2xl font-semibold">Bukti penerimaan</h2>
    <p>Diterima dengan baik oleh <strong>{r.by}</strong><span className="block text-ink-muted">Dikonfirmasi {waktu(r.at)}</span></p>
    <ul className="grid grid-cols-3 gap-2">{r.photos.map((id, n) => <li key={id}><a href={`/api/v1/files/${id}`} target="_blank"><img src={`/api/v1/files/${id}`} alt={`Foto barang diterima ${n + 1}`} className="aspect-square w-full rounded-xl bg-sand-100 object-cover" /></a></li>)}</ul>
    {r.note && <p className="break-words">{r.note}</p>}
    <details className="text-ink-muted"><summary className="font-semibold text-ink">Pernyataan yang disetujui</summary><ul className="mt-2 list-disc space-y-1 pl-5">{r.statements.map((s) => <li key={s}>{s}</li>)}</ul></details>
  </section>
);
