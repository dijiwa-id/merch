"use client";
import { useId, useState } from "react";
import { api, message } from "@/lib/api";
import { blank, type Field, type Values } from "@/lib/fields";
import { Notice } from "./ui";

/** Mengecilkan foto di browser supaya halaman tetap ringan. `fill` memberi latar pada gambar transparan. */
export async function shrink(file: Blob, max = 1600, fill?: string) {
  const img = await createImageBitmap(file).catch(() => { throw new Error("Berkas ini bukan gambar yang bisa dibaca."); });
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
  [c.width, c.height] = [Math.round(img.width * k), Math.round(img.height * k)];
  const g = c.getContext("2d")!;
  if (fill) { g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Gambar gagal diproses."))), "image/webp", 0.86));
}
export async function upload(kind: "file" | "model", data: Blob, name: string) {
  const f = new FormData();
  f.set(kind, data, name);
  return (await api<{ url: string }>("ops/files", "POST", f)).url;
}

type Change = (v: any) => void;
export function Fields({ fields, value, onChange }: { fields: Field[]; value: Values; onChange: (v: Values) => void }) {
  return <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">{fields.map((f) => <One key={f.k} f={f} value={value[f.k]} onChange={(v) => onChange({ ...value, [f.k]: v })} />)}</div>;
}

function One({ f, value, onChange }: { f: Field; value: any; onChange: Change }) {
  const id = useId();
  const help = f.help && <span id={`${id}-h`} className="mt-1.5 block text-xs text-ink-soft">{f.help}</span>;
  const base = { className: "field", "aria-describedby": f.help ? `${id}-h` : undefined };
  switch (f.type) {
    case "text": return <label className="block"><span className="label">{f.label}</span><input {...base} value={value ?? ""} minLength={f.min} maxLength={f.max} required={!!f.min} list={f.suggest && id} onChange={(e) => onChange(e.target.value)} />{f.suggest && <datalist id={id}>{f.suggest.map((s) => <option key={s} value={s} />)}</datalist>}{help}</label>;
    case "link": return <label className="block"><span className="label">{f.label}</span><input {...base} value={value ?? ""} maxLength={300} required onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "area": return <label className="block sm:col-span-2"><span className="label">{f.label}</span><textarea {...base} rows={3} value={value ?? ""} minLength={f.min} maxLength={f.max} required={!!f.min} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "int": return <label className="block"><span className="label">{f.label}</span><input {...base} className="field font-mono" type="number" step={1} min={f.min} max={f.max} required value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? "" : +e.target.value)} />{help}</label>;
    case "flag": return <label className="flex items-center gap-3 self-center text-sm font-semibold"><input type="checkbox" className="size-5 shrink-0 accent-ink" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{f.label}</label>;
    case "pick": return f.locked ? <p className="self-center text-sm font-semibold">{f.options.find(([o]) => o === value)?.[1]}</p>
      : <label className="block"><span className="label">{f.label}</span><select {...base} value={value} onChange={(e) => onChange(e.target.value)}>{f.options.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>{help}</label>;
    case "color": return <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm sm:col-span-2"><legend className="label">{f.label}</legend>
      <label className="flex items-center gap-3"><input type="checkbox" className="size-5 accent-ink" checked={value === null} onChange={(e) => onChange(e.target.checked ? null : "#D9B98A")} />{f.none}</label>
      {value !== null && <label className="flex items-center gap-2.5"><input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-11 rounded-lg border border-sand-300 bg-white p-1" />Warna tetap</label>}{help}</fieldset>;
    case "image": case "model": return <Upload f={f} value={value} onChange={onChange} />;
    case "group": return <fieldset className="rounded-2xl border border-sand-200 p-4 sm:col-span-2"><legend className="px-1.5 text-sm font-semibold">{f.label}</legend>{f.help && <p className="mb-3 text-xs text-ink-soft">{f.help}</p>}<Fields fields={f.of} value={value ?? {}} onChange={onChange} /></fieldset>;
    case "list": return <List f={f} value={value ?? []} onChange={onChange} />;
  }
}

function Upload({ f, value, onChange }: { f: Extract<Field, { type: "image" | "model" }>; value: string | null; onChange: Change }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const model = f.type === "model", drop = model || (f.type === "image" && f.optional);
  return (
    <div className="sm:col-span-2">
      <span className="label">{f.label}</span>
      <div className="flex flex-wrap items-center gap-4">
        {!model && value && <img src={value} alt="" className="h-24 max-w-48 rounded-xl bg-sand-100 object-cover" />}
        <label className="btn-line cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-amber">{busy ? "Mengunggah…" : value ? "Ganti berkas" : "Unggah berkas"}
          <input type="file" className="sr-only" disabled={busy} aria-label={f.label} accept={model ? ".glb,model/gltf-binary" : "image/png,image/jpeg,image/webp"} onChange={async (e) => {
            const input = e.currentTarget, file = input.files?.[0];
            if (!file) return;
            setBusy(true); setError("");
            try { onChange(await upload(model ? "model" : "file", model ? file : await shrink(file), file.name)); } catch (err) { setError(message(err)); }
            input.value = ""; setBusy(false);
          }} /></label>
        {drop && (value ? <button type="button" className="text-sm font-semibold text-bad underline underline-offset-4" onClick={() => onChange(null)}>Pakai bawaan</button> : <span className="text-sm text-ink-muted">Memakai bawaan</span>)}
        {model && value && <span className="text-sm text-ok">Memakai model unggahan</span>}
      </div>
      {f.help && <p className="mt-1.5 text-xs text-ink-soft">{f.help}</p>}
      {error && <div className="mt-2"><Notice>{error}</Notice></div>}
    </div>
  );
}

function List({ f, value, onChange }: { f: Extract<Field, { type: "list" }>; value: Values[]; onChange: Change }) {
  const swap = (i: number, j: number) => { const n = [...value]; [n[i], n[j]] = [n[j]!, n[i]!]; onChange(n); };
  const small = "grid size-9 place-items-center rounded-full border border-sand-300 text-sm transition-colors hover:bg-sand-100 disabled:opacity-35";
  return (
    <fieldset className="sm:col-span-2"><legend className="label">{f.label}</legend>
      {f.help && <p className="mb-2 text-xs text-ink-soft">{f.help}</p>}
      <ol className="space-y-3">{value.map((v, i) => (
        <li key={i} className="flex gap-3 rounded-2xl border border-sand-200 p-4 max-sm:flex-col-reverse">
          <div className="min-w-0 flex-1"><Fields fields={f.of} value={v} onChange={(x) => onChange(value.map((o, n) => (n === i ? x : o)))} /></div>
          <div className="flex shrink-0 gap-1.5 self-start max-sm:self-end">
            <button type="button" className={small} disabled={!i} onClick={() => swap(i, i - 1)} aria-label={`Naikkan ${f.item} ${i + 1}`}>↑</button>
            <button type="button" className={small} disabled={i === value.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Turunkan ${f.item} ${i + 1}`}>↓</button>
            {f.min < f.max && <button type="button" className={`${small} text-bad`} disabled={value.length <= f.min} onClick={() => onChange(value.filter((_, n) => n !== i))} aria-label={`Hapus ${f.item} ${i + 1}`}>×</button>}
          </div>
        </li>
      ))}</ol>
      {value.length < f.max && <button type="button" className="btn-line mt-3" onClick={() => onChange([...value, blank(f.of)])}>Tambah {f.item.toLowerCase()}</button>}
    </fieldset>
  );
}
