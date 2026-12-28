"use client";
import Link from "@/components/Link";
import { useEffect, useRef, useState } from "react";
import { api, message } from "@/lib/api";
import { pieces } from "@/lib/chat";

type Msg = { me: boolean; text: string };
const KEY = "djw_chat";
const ASK = ["Souvenir apa yang cocok untuk pernikahan?", "Berapa minimal pemesanan?", "Berapa lama proses produksinya?"];
const GO = [["/catalog", "Lihat katalog"], ["/onboarding", "Mulai pesanan"], ["/order-guide", "Cara pesan"], ["/terms", "Syarat & Ketentuan"]] as const;
const chip = "rounded-full border border-sand-300 bg-white px-4 py-2 text-left text-sm font-medium transition-colors hover:border-ink hover:bg-sand-50";
const bubble = (me: boolean) => `w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${me ? "ml-auto rounded-br-md bg-ink text-white" : "rounded-bl-md bg-sand-100"}`;

/** `on`: n8n tersambung. Tanpa itu tombol tetap berguna sebagai jalan pintas ke halaman dan email. */
export function Chat({ on, email }: { on: boolean; email: string }) {
  const [open, setOpen] = useState(false), [msgs, setMsgs] = useState<Msg[]>([]), [draft, setDraft] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const session = useRef(""), log = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null), panel = useRef<HTMLDivElement>(null), toggle = useRef<HTMLButtonElement>(null);
  // Percakapan bertahan selama tab ini terbuka, termasuk sesudah pindah halaman.
  useEffect(() => {
    try { const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); if (v?.session) { session.current = v.session; setMsgs(v.msgs); } } catch { /* penyimpanan dimatikan */ }
    session.current ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");
  }, []);
  useEffect(() => { if (msgs.length) try { sessionStorage.setItem(KEY, JSON.stringify({ session: session.current, msgs: msgs.slice(-40) })); } catch { /* sama */ } }, [msgs]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [msgs, busy, open, error]);
  useEffect(() => { if (open) (input.current ?? panel.current)?.focus(); }, [open]);
  const close = () => { setOpen(false); toggle.current?.focus(); };
  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    setError(""); setBusy(true); setDraft(""); setMsgs((m) => [...m, { me: true, text }]);
    try { const { reply } = await api<{ reply: string }>("chat", "POST", { session: session.current, text }); setMsgs((m) => [...m, { me: false, text: reply }]); }
    // Pesan yang gagal kembali ke kotak tulis supaya tidak perlu diketik ulang.
    catch (e) { setError(message(e)); setDraft(text); setMsgs((m) => m.slice(0, -1)); } finally { setBusy(false); input.current?.focus(); }
  };
  return (
    <div className="print:hidden" onKeyDown={(e) => { if (e.key === "Escape" && open) close(); }}>
      {open && (
        <div ref={panel} tabIndex={-1} id="chat" role="dialog" aria-label="Asisten dijiwa" className={`card fixed inset-x-3 bottom-3 z-50 flex max-h-[calc(100dvh-1.5rem)] animate-rise flex-col overflow-hidden shadow-2xl focus:outline-none sm:inset-x-auto sm:bottom-24 sm:right-6 sm:max-h-[calc(100dvh-8rem)] sm:w-96 ${on ? "h-[36rem]" : ""}`}>
          <div className="flex items-center gap-3 border-b border-sand-200 px-5 py-4">
            <img src="/mark.svg" alt="" className="size-9" />
            <div className="min-w-0 flex-1"><h2 className="font-serif text-xl font-semibold leading-tight">Asisten dijiwa</h2><p className="text-xs text-ink-muted">{on ? "Dijawab AI, bisa saja keliru" : "Jalan pintas dan kontak"}</p></div>
            <button type="button" aria-label="Tutup percakapan" onClick={close} className="grid size-10 place-items-center rounded-full hover:bg-sand-100"><svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button>
          </div>
          <div ref={log} role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-5">
            <p className={bubble(false)}>{on ? "Halo! Ada yang bisa saya bantu soal souvenir, harga, atau cara pesan?" : "Halo! Mau mulai dari mana?"}</p>
            {msgs.map((m, i) => <p key={i} className={bubble(m.me)}>{m.me ? m.text : pieces(m.text).map((p, k) => p.href ? <a key={k} href={p.href} {...(p.href.startsWith("/") ? {} : { target: "_blank", rel: "noreferrer" })} className="font-semibold text-amber underline underline-offset-4">{p.text}</a> : p.bold ? <strong key={k}>{p.text}</strong> : p.text)}</p>)}
            {busy && <p className={bubble(false)}><span className="sr-only">Menulis jawaban</span><span aria-hidden className="flex gap-1 py-1.5">{[0, 1, 2].map((n) => <span key={n} className="size-1.5 animate-pulse rounded-full bg-ink-soft" style={{ animationDelay: `${n * 200}ms` }} />)}</span></p>}
            {error && <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-2.5 text-sm text-bad">{error}</p>}
            {!on ? <><div className="flex flex-wrap gap-2 pt-1">{GO.map(([href, label]) => <Link key={href} href={href} className={chip}>{label}</Link>)}</div><p className="pt-2 text-sm text-ink-muted">Pertanyaan lain? Tulis ke <a href={`mailto:${email}`} className="font-semibold text-ink underline underline-offset-4">{email}</a>.</p></>
              : !msgs.length && !busy && <div className="flex flex-col items-start gap-2 pt-1">{ASK.map((q) => <button key={q} type="button" className={chip} onClick={() => send(q)}>{q}</button>)}</div>}
          </div>
          {on && (
            <form className="flex items-end gap-2 border-t border-sand-200 p-3" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
              <textarea ref={input} rows={1} maxLength={500} value={draft} aria-label="Tulis pesan" placeholder="Tulis pertanyaan…" className="field max-h-28 min-h-11 resize-none [field-sizing:content] max-sm:text-base" onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); } }} />
              <button aria-label="Kirim" disabled={busy || !draft.trim()} className="btn size-11 shrink-0 !p-0"><svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
            </form>
          )}
        </div>
      )}
      <button ref={toggle} type="button" aria-expanded={open} aria-controls="chat" onClick={() => (open ? close() : setOpen(true))} className={`btn-line fixed bottom-4 right-4 z-40 !min-h-12 !border-sand-300 shadow-lg sm:bottom-6 sm:right-6 ${open ? "max-sm:hidden" : ""}`}>
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5z" /></svg>
        Tanya dijiwa
      </button>
    </div>
  );
}
