"use client";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import Link from "@/components/Link";
import { api, message } from "@/lib/api";
import { COLUMNS, KINDS, PRIORITIES, type Check, type Column, type Task } from "@/lib/board";
import { tanggal, waktu } from "@/lib/types";
import { useAction } from "./actions";
import { Notice } from "./ui";

const COLS = Object.entries(COLUMNS) as [Column, string][];
const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Kartu dipindah dengan seret, atau lewat pilihan kolom untuk layar sentuh dan keyboard. */
export function Board({ tasks, now, link }: { tasks: Task[]; now: string; link: string }) {
  const router = useRouter(), [error, setError] = useState(""), [over, setOver] = useState<string | null>(null), dragged = useRef<string | null>(null);
  const [list, move] = useOptimistic(tasks, (all, m: { id: string; status: Column; before: string | null }) => {
    const card = { ...all.find((t) => t.id === m.id)!, status: m.status }, rest = all.filter((t) => t.id !== m.id), at = rest.findIndex((t) => t.id === m.before);
    return at < 0 ? [...rest, card] : rest.toSpliced(at, 0, card);
  });
  useEffect(() => { const t = setInterval(() => document.visibilityState === "visible" && !dragged.current && !document.querySelector("dialog[open]") && router.refresh(), 30_000); return () => clearInterval(t); }, [router]);
  const put = (id: string, status: Column, before: string | null) => id !== before && startTransition(async () => {
    setError(""); move({ id, status, before });
    try { await api(`ops/tasks/${id}`, "PATCH", { status, before }); } catch (e) { setError(message(e)); }
    router.refresh();
  });
  const drop = (status: Column, before: string | null) => (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); const id = dragged.current; dragged.current = null; setOver(null); if (id) put(id, status, before); };
  return <>
    {error && <div className="mb-4"><Notice>{error}</Notice></div>}
    <div className="relative -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:-mx-7 sm:px-7 xl:mx-0 xl:grid xl:grid-cols-4 xl:px-0">{COLS.map(([col, label]) => { const cards = list.filter((t) => t.status === col); return (
      <section key={col} aria-label={label} onDragOver={(e) => { e.preventDefault(); setOver(col); }} onDrop={drop(col, null)} className={`flex w-[82vw] max-w-80 shrink-0 snap-start flex-col rounded-3xl border p-3 transition-colors xl:w-auto xl:max-w-none ${over === col ? "border-ink bg-sand-200" : "border-sand-200 bg-sand-100"}`}>
        <h2 className="flex items-center justify-between px-2 pb-3 pt-1 text-sm font-semibold">{label}<span className="font-mono text-ink-muted">{cards.length}</span></h2>
        <ul className="flex min-h-24 flex-1 flex-col gap-3">{cards.map((t) => { const late = t.status !== "DONE" && !!t.due_date && t.due_date < now, done = t.checklist.filter((c) => c.done).length; return (
          <li key={t.id} draggable onDragStart={(e) => { dragged.current = t.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.title); }} onDragEnd={() => { dragged.current = null; setOver(null); }} onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setOver(t.id); }} onDrop={drop(col, t.id)}
            className={`cursor-grab rounded-2xl border bg-white p-4 shadow-sm active:cursor-grabbing ${over === t.id ? "border-ink" : "border-sand-200"}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-sand-200 px-2.5 py-1 font-semibold">{KINDS[t.kind]}</span>{t.priority === "HIGH" && <span className="rounded-full bg-bad-soft px-2.5 py-1 font-semibold text-bad">Mendesak</span>}{t.auto_key && <span className="text-ink-soft">Otomatis</span>}</div>
            <Link href={`${link}task=${t.id}`} scroll={false} draggable={false} className="block text-sm font-semibold leading-snug underline-offset-4 hover:underline">{t.title}</Link>
            {t.order_number && <p className="mt-1 font-mono text-xs text-ink-muted">{t.order_number}</p>}
            <div className="mt-3 flex items-end justify-between gap-3 text-xs text-ink-muted"><span className="space-y-0.5">{t.due_date && <span className={`block ${late ? "font-semibold text-bad" : ""}`}>{late ? "Lewat " : ""}{tanggal(t.due_date)}</span>}{(t.checklist.length > 0 || t.comments > 0) && <span className="block">{[t.checklist.length > 0 && `${done}/${t.checklist.length} selesai`, t.comments > 0 && `${t.comments} komentar`].filter(Boolean).join(", ")}</span>}</span>
              {t.assignee ? <span title={t.assignee} className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-semibold text-white"><span aria-hidden>{initials(t.assignee)}</span><span className="sr-only">{t.assignee}</span></span> : <span>Belum ada PJ</span>}</div>
            <select aria-label={`Pindahkan ${t.title}`} value={t.status} onChange={(e) => put(t.id, e.target.value as Column, null)} className="field mt-3 !py-1.5 text-xs pointer-fine:sr-only pointer-fine:focus:not-sr-only">{COLS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
          </li>); })}
          {cards.length === 0 && <li className="grid flex-1 place-items-center rounded-2xl border border-dashed border-sand-300 p-6 text-center text-xs text-ink-soft">Kosong</li>}</ul>
      </section>); })}</div>
  </>;
}

type Option = { id: string; name: string };
type Props = { task: (Task & { created_by: string; created_at: string }) | null; order: string; back: string; staff: Option[]; orders: Option[]; comments: { id: number; actor: string; body: string; created_at: string }[]; openOrder: boolean };
export function TaskDialog({ task, order, back, staff, orders, comments, openOrder }: Props) {
  const ref = useRef<HTMLDialogElement>(null), router = useRouter(), { busy, error, run } = useAction(), talk = useAction();
  const [checks, setChecks] = useState<Check[]>(task?.checklist ?? []), [item, setItem] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  const close = () => { router.push(back, { scroll: false }); router.refresh(); };
  const add = () => { if (item.trim()) { setChecks([...checks, { text: item.trim(), done: false }]); setItem(""); } };
  const pick = (name: string, label: string, options: [string, string][], value: string) => <label className="block"><span className="label">{label}</span><select name={name} className="field" defaultValue={value}>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>;
  return (
    <dialog ref={ref} onClose={close} aria-labelledby="task-title" className="m-auto max-h-[92dvh] w-[min(94vw,760px)] overflow-y-auto rounded-3xl bg-white p-5 text-ink shadow-2xl backdrop:bg-ink/50 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="task-title" className="font-serif text-3xl font-semibold">{task ? "Detail tugas" : "Tugas baru"}</h2>{task && <p className="mt-1 text-xs text-ink-soft">Dibuat {task.created_by === "Otomatis" ? "otomatis" : `oleh ${task.created_by}`}, {waktu(task.created_at)}.{task.auto_key && " Kartu ini maju sendiri mengikuti status pesanan."}</p>}</div><button type="button" className="btn-line" onClick={() => ref.current?.close()}>Tutup</button></div>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); run(async () => { await api(task ? `ops/tasks/${task.id}` : "ops/tasks", task ? "PUT" : "POST", { ...d, checklist: checks, rev: task?.rev }); ref.current?.close(); }); }}>
        <label className="block"><span className="label">Judul</span><input name="title" className="field" required minLength={3} maxLength={160} defaultValue={task?.title} /></label>
        <label className="block"><span className="label">Keterangan</span><textarea name="note" className="field" rows={3} maxLength={2000} defaultValue={task?.note} /></label>
        <div className="grid gap-4 sm:grid-cols-3">
          {pick("status", "Kolom", COLS, task?.status ?? "TODO")}{pick("kind", "Jenis", Object.entries(KINDS), task?.kind ?? "GENERAL")}{pick("priority", "Prioritas", Object.entries(PRIORITIES), task?.priority ?? "NORMAL")}
          {pick("assignee_id", "Penanggung jawab", [["", "Belum ditentukan"], ...staff.map((s): [string, string] => [s.id, s.name])], task?.assignee_id ?? "")}
          <label className="block"><span className="label">Tenggat</span><input type="date" name="due_date" className="field font-mono" defaultValue={task?.due_date ?? ""} /></label>
          {task?.auto_key ? <div><span className="label">Pesanan</span><p className="field font-mono">{task.order_number}</p></div> : pick("order_id", "Pesanan", [["", "Tidak terkait pesanan"], ...orders.map((o): [string, string] => [o.id, o.name])], task ? task.order_id ?? "" : order)}
        </div>
        <fieldset><legend className="label">Daftar periksa</legend>
          <ul className="space-y-1.5">{checks.map((c, n) => <li key={n} className="flex items-center gap-3 text-sm"><label className="flex flex-1 items-center gap-3"><input type="checkbox" className="size-4 shrink-0 accent-ink" checked={c.done} onChange={(e) => setChecks(checks.with(n, { ...c, done: e.target.checked }))} /><span className={c.done ? "text-ink-soft line-through" : ""}>{c.text}</span></label><button type="button" aria-label={`Hapus ${c.text}`} className="px-2 py-1 text-bad" onClick={() => setChecks(checks.toSpliced(n, 1))}>×</button></li>)}</ul>
          <div className="mt-2 flex gap-2"><input aria-label="Butir baru" className="field" maxLength={160} value={item} onChange={(e) => setItem(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} /><button type="button" className="btn-line" onClick={add}>Tambah</button></div></fieldset>
        {error && <Notice>{error}</Notice>}
        <div className="flex flex-wrap items-center gap-2"><button className="btn" disabled={busy}>{busy ? "Menyimpan…" : task ? "Simpan" : "Buat tugas"}</button>{task?.order_id && openOrder && <Link href={`/ops/orders/${task.order_id}`} className="btn-line">Buka pesanan</Link>}
          {task && <button type="button" className="ml-auto text-sm font-semibold text-bad underline underline-offset-4" disabled={busy} onClick={() => confirm("Arsipkan tugas ini? Kartunya hilang dari papan.") && run(async () => { await api(`ops/tasks/${task.id}`, "DELETE"); ref.current?.close(); })}>Arsipkan</button>}</div>
      </form>
      {task && <section className="mt-6 border-t border-sand-200 pt-5"><h3 className="text-sm font-semibold">Komentar</h3>
        <ul className="mt-2 divide-y divide-sand-200 text-sm">{comments.map((c) => <li key={c.id} className="py-2.5"><span className="text-xs text-ink-soft">{c.actor}, {waktu(c.created_at)}</span><p className="whitespace-pre-line break-words">{c.body}</p></li>)}</ul>
        <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, d = Object.fromEntries(new FormData(f)); talk.run(async () => { await api(`ops/tasks/${task.id}/comments`, "POST", d); f.reset(); router.refresh(); }); }}><textarea name="text" aria-label="Komentar baru" className="field" rows={2} required maxLength={1000} />{talk.error && <Notice>{talk.error}</Notice>}<button className="btn-line" disabled={talk.busy}>{talk.busy ? "Mengirim…" : "Kirim komentar"}</button></form></section>}
    </dialog>
  );
}
