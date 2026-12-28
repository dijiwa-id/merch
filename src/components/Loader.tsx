export const Loader = ({ children, className = "" }: { children?: React.ReactNode; className?: string }) => (
  <div role="status" className={`grid place-content-center justify-items-center gap-4 text-sm ${className}`}>
    <span aria-hidden className="loader" />{children ?? <span className="sr-only">Memuat halaman</span>}
  </div>
);
