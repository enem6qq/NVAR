import type { ReactNode } from "react";

const TONES: Record<string, string> = {
  new: "bg-accent/30 text-accent-ink",
  requested: "bg-accent/30 text-accent-ink",
  contacted: "bg-sky-100 text-sky-900",
  scheduled: "bg-violet-100 text-violet-900",
  measure: "bg-sky-100 text-sky-900",
  quote: "bg-violet-100 text-violet-900",
  confirmed: "bg-emerald-100 text-emerald-900",
  production: "bg-orange-100 text-orange-900",
  install: "bg-amber-100 text-amber-900",
  done: "bg-ink/10 text-ink-2",
  converted: "bg-emerald-100 text-emerald-900",
  cancelled: "bg-bad/10 text-bad",
  declined: "bg-bad/10 text-bad",
};

export function Badge({ status, children }: { status: string; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[status] ?? "bg-paper-2"}`}>{children}</span>;
}

export function Card({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-card ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted">{children}</p>;
}

// Ausklappbares Formular ohne JS (details/summary)
export function Disclosure({ label, children, open = false }: { label: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-xl border border-dashed border-line bg-paper/50 [&_summary::-webkit-details-marker]:hidden">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-ink-2 hover:text-ink">
        <span className="me-2 inline-block transition group-open:rotate-45">＋</span>
        {label}
      </summary>
      <div className="border-t border-line p-4">{children}</div>
    </details>
  );
}
