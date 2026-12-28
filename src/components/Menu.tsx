"use client";
import { usePathname } from "next/navigation";
import { useId, useRef } from "react";
import Link from "./Link";

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current" strokeWidth={1.75} strokeLinecap="round" aria-hidden><path d={d} /></svg>;

/** Semua tautan dalam satu tombol untuk layar kecil. Popover bawaan browser mengurus Esc, ketukan di luar, dan fokus. */
export function Menu({ links, light, children }: { links: { href: string; label: string }[]; light?: boolean; children?: React.ReactNode }) {
  const id = useId(), panel = useRef<HTMLDivElement>(null), path = usePathname();
  return (
    <>
      <button type="button" popoverTarget={id} aria-label="Buka menu" className={`-mr-2 grid size-11 place-items-center rounded-full transition-colors ${light ? "hover:bg-white/15" : "hover:bg-sand-100"}`}><Icon d="M4 8h16M4 16h16" /></button>
      <div ref={panel} id={id} popover="auto" onClick={(e) => (e.target as Element).closest("a") && panel.current?.hidePopover()}
        className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-[min(86vw,340px)] translate-x-full flex-col overflow-y-auto bg-white p-5 text-ink shadow-2xl transition-[translate,display,overlay] transition-discrete duration-300 ease-out backdrop:bg-ink/50 open:flex open:translate-x-0 starting:open:translate-x-full">
        <button type="button" popoverTarget={id} popoverTargetAction="hide" aria-label="Tutup menu" className="grid size-11 place-items-center self-end rounded-full hover:bg-sand-100"><Icon d="M6 6l12 12M18 6L6 18" /></button>
        <nav aria-label="Menu"><ul className="divide-y divide-sand-200">{links.map((l) => (
          <li key={l.href + l.label}><Link href={l.href} aria-current={path === l.href || path.startsWith(`${l.href}/`) ? "page" : undefined} className="block py-3.5 text-lg font-medium aria-[current]:font-semibold aria-[current]:text-amber">{l.label}</Link></li>))}</ul></nav>
        {children && <div className="mt-auto grid gap-3 pt-8">{children}</div>}
      </div>
    </>
  );
}
