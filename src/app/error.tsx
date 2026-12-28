"use client";
import { Wordmark } from "@/components/ui";
export default ({ reset }: { reset: () => void }) => <main className="grid min-h-dvh place-items-center p-6 text-center"><div><Wordmark /><h1 className="mt-10 font-serif text-5xl font-semibold">Ada yang tidak beres</h1><p className="mt-3 text-ink-muted">Data Anda aman. Coba muat ulang bagian ini.</p><button className="btn mt-6" onClick={reset}>Coba lagi</button></div></main>;
