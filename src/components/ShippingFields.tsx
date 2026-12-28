"use client";
import { useEffect, useRef, useState } from "react";
import { api, message } from "@/lib/api";
import { PROVINCES, type Point, type Shipping } from "@/lib/shipping";

export function ShippingFields({ value }: { value: Partial<Shipping> }) {
  const [raw, setRaw] = useState(value.map ?? ""), [point, setPoint] = useState<Point | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [locate, setLocate] = useState(false);
  const box = useRef<HTMLFieldSetElement>(null), turn = useRef(0);
  // Browser hanya memberi lokasi di alamat https atau localhost.
  useEffect(() => setLocate(window.isSecureContext && "geolocation" in navigator), []);
  const check = async (v: string) => {
    const n = ++turn.current; setPoint(null); setNote("");
    if (!v.trim()) return;
    setBusy(true);
    try { const p = await api<Point>("maps", "POST", { value: v }); if (n === turn.current) setPoint(p); } catch (e) { if (n === turn.current) setNote(message(e)); } finally { if (n === turn.current) setBusy(false); }
  };
  useEffect(() => { if (value.map) check(value.map); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const here = () => { setNote(""); setBusy(true); navigator.geolocation.getCurrentPosition(({ coords: c }) => { const v = `${c.latitude.toFixed(6)}, ${c.longitude.toFixed(6)}`; setRaw(v); check(v); }, () => { setBusy(false); setNote("Lokasi tidak bisa dibaca. Izinkan akses lokasi, atau tempel tautan dari Google Maps."); }, { enableHighAccuracy: true, timeout: 15000 }); };
  const search = () => { const f = (n: string) => box.current?.querySelector<HTMLInputElement>(`[name=${n}]`)?.value ?? ""; open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(["street", "district", "city", "postal"].map(f).filter(Boolean).join(", ") || "Indonesia")}`, "_blank", "noopener"); };
  return (
    <fieldset ref={box} className="space-y-3 border-t border-sand-200 pt-5">
      <legend className="float-left mb-3 w-full font-serif text-xl font-semibold">Alamat pengiriman</legend>
      <label className="clear-both block"><span className="label">Jalan, nomor, RT/RW</span><textarea name="street" defaultValue={value.street} className="field" rows={2} required minLength={8} maxLength={200} autoComplete="street-address" placeholder="Jl. Melati No. 8, RT 02/RW 05" /></label>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <label><span className="label">Kecamatan</span><input name="district" defaultValue={value.district} className="field" required minLength={3} maxLength={60} autoComplete="address-level3" /></label>
        <label><span className="label">Kota atau kabupaten</span><input name="city" defaultValue={value.city} className="field" required minLength={3} maxLength={60} autoComplete="address-level2" /></label>
        <label><span className="label">Provinsi</span><select name="province" defaultValue={value.province ?? ""} className="field" required autoComplete="address-level1"><option value="" disabled>Pilih provinsi</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label><span className="label">Kode pos</span><input name="postal" defaultValue={value.postal} className="field font-mono" required inputMode="numeric" pattern="[1-9][0-9]{4}" title="5 angka" maxLength={5} autoComplete="postal-code" /></label>
      </div>
      <label className="block"><span className="label">Patokan (opsional)</span><input name="landmark" defaultValue={value.landmark} className="field" maxLength={120} placeholder="Seberang masjid, pagar hijau" /></label>
      <div className="space-y-3 rounded-2xl bg-sand-100 p-4">
        <label className="block"><span className="label">Titik Google Maps</span><input value={raw} onChange={(e) => { setRaw(e.target.value); setPoint(null); setNote(""); turn.current++; setBusy(false); }} onBlur={() => { if (!point && !busy) check(raw); }} onPaste={(e) => { const v = e.clipboardData.getData("text"); if (v && !raw) { e.preventDefault(); setRaw(v.trim()); check(v.trim()); } }} className="field bg-white" required maxLength={2000} autoComplete="off" placeholder="https://maps.app.goo.gl/…" aria-describedby="map-help" aria-invalid={!!note} /></label>
        <input type="hidden" name="map" value={point?.url ?? raw} />
        <p id="map-help" className="text-xs leading-relaxed text-ink-muted">Di Google Maps, tahan titik tujuan, tekan Bagikan, lalu salin tautannya ke sini.</p>
        <div className="flex flex-wrap gap-2"><button type="button" className="btn-line" onClick={search}>Cari di Google Maps</button>{locate && <button type="button" className="btn-line" disabled={busy} onClick={here}>Pakai lokasi saya</button>}</div>
        <div aria-live="polite" className="space-y-2 text-sm">
          {busy && <p className="text-ink-muted">Memeriksa titik…</p>}
          {note && <p className="text-bad">{note}</p>}
          {point && (point.q ? <><iframe title="Pratinjau titik pengiriman" src={`https://www.google.com/maps?q=${encodeURIComponent(point.q)}&z=16&hl=id&output=embed`} loading="lazy" referrerPolicy="no-referrer" className="h-52 w-full rounded-xl border border-sand-300 bg-sand-200" /><p className="font-semibold text-ok">Titik tersimpan. Pastikan pin sesuai lokasi pengiriman.</p></> : <p className="text-ok">Tautan diterima. Pratinjau belum bisa ditampilkan, <a href={point.url} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">periksa di Google Maps</a>.</p>)}
        </div>
      </div>
    </fieldset>
  );
}
