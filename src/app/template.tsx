/** Re-mounts on every route change, giving each page a short, opacity-only fade-in (no transform, so sticky/fixed children are unaffected). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-fade">{children}</div>;
}
