const TERMS = "Syarat & Ketentuan";

/** Kotak persetujuan. Kata "Syarat & Ketentuan" di dalamnya menjadi tautan, supaya pelanggan bisa membacanya sebelum mencentang. */
export function Consent({ name, children, checked, href = "/terms" }: { name: string; children: string; checked?: boolean; href?: string }) {
  const [before, after] = children.split(TERMS);
  return (
    <label className="flex gap-3 text-sm leading-relaxed">
      <input type="checkbox" name={name} value="yes" required defaultChecked={checked} className="mt-0.5 size-5 shrink-0 accent-ink" />
      <span>{before}{after !== undefined && <><a href={href} target="_blank" className="font-semibold text-amber underline underline-offset-4">{TERMS}</a>{after}</>}</span>
    </label>
  );
}
