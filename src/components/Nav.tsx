"use client";
import Link from "@/components/Link";
import { usePathname } from "next/navigation";

export function Nav({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Menu utama" className="-mx-1 flex gap-1 overflow-x-auto px-1 lg:flex-col">
      {links.map((l) => (
        <Link key={l.href} href={l.href} aria-current={path.startsWith(l.href) ? "page" : undefined}
          className="shrink-0 rounded-2xl px-4 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:bg-sand-100 hover:text-ink aria-[current]:bg-ink aria-[current]:font-semibold aria-[current]:text-white">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
