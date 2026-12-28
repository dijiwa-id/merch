"use client";
import NextLink, { useLinkStatus } from "next/link";
import { createPortal } from "react-dom";
import { Loader } from "./Loader";

/** Tautan dengan loader yang baru terlihat bila halaman tujuan lambat. Sengaja bukan loading.tsx: React menahan layar itu minimal 300 ms, padahal halaman biasanya siap dalam puluhan milidetik. */
export default function Link({ children, ...p }: React.ComponentProps<typeof NextLink>) {
  return <NextLink {...p}>{children}<Pending /></NextLink>;
}
function Pending() {
  return useLinkStatus().pending && createPortal(<div className="pointer-events-none fixed inset-0 z-50 grid animate-late place-items-center bg-sand-50/80 text-ink backdrop-blur-sm"><Loader /></div>, document.body);
}
