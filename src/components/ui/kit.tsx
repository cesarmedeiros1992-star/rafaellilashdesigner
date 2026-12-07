/**
 * Kit de interface: componentes simples, acessíveis e com área de toque ≥ 44px.
 */
import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";
import { Crown } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "gold" | "dark";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-rose-deep shadow-sm",
  secondary: "bg-white text-ink border border-nude-dark hover:border-brand",
  ghost: "text-ink hover:bg-nude",
  danger: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  gold: "bg-gold text-white hover:brightness-95 shadow-sm",
  dark: "bg-ink text-white hover:bg-black",
};
const sizes = { sm: "min-h-9 px-3 text-sm", md: "min-h-11 px-5 text-[15px]", lg: "min-h-13 px-7 text-base" };

export function buttonClass(variant: Variant = "primary", size: keyof typeof sizes = "md", extra?: string) {
  return clsx(
    "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none select-none",
    variants[variant],
    sizes[size],
    extra,
  );
}

export function Button({ variant = "primary", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={clsx("rounded-2xl border border-nude-dark/70 bg-white p-5 shadow-[0_1px_2px_rgba(43,32,36,0.04)]", className)} {...props} />;
}

export function Badge({ className, ...props }: ComponentProps<"span">) {
  return <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium", className)} {...props} />;
}

/** Selo dourado das assinantes */
export function SubscriberBadge({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span
      title="Assinante do Clube"
      className={clsx("inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#d8b46a] to-gold font-semibold text-white shadow-sm",
        compact ? "p-1" : "px-2.5 py-0.5 text-xs", className)}
    >
      <Crown aria-hidden className={compact ? "size-3" : "size-3.5"} />
      {!compact && "Assinante"}
      {compact && <span className="sr-only">Assinante</span>}
    </span>
  );
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={clsx("mb-1.5 block text-sm font-medium text-ink/80", className)} {...props} />;
}

const fieldBase =
  "w-full rounded-xl border border-nude-dark bg-white px-4 text-base text-ink placeholder:text-ink/40 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-nude/50";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={clsx(fieldBase, "min-h-12", className)} {...props} />;
}
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={clsx(fieldBase, "py-3", className)} {...props} />;
}
export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={clsx(fieldBase, "min-h-12 appearance-none bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10", className)}
    style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232B2024' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
    {...props} />;
}

export function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor?: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-ink/55">{hint}</p>}
      {error && <p className="mt-1 text-sm text-red-700" role="alert">{error}</p>}
    </div>
  );
}

export function Checkbox({ label, className, ...props }: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className={clsx("flex cursor-pointer items-start gap-3 py-1 text-sm leading-snug", className)}>
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--brand-primary)]" {...props} />
      <span>{label}</span>
    </label>
  );
}

export function Alert({ tone = "info", children, className }: { tone?: "info" | "error" | "success" | "warning"; children: ReactNode; className?: string }) {
  const tones = {
    info: "bg-nude/60 border-nude-dark text-ink",
    error: "bg-red-50 border-red-200 text-red-900",
    success: "bg-emerald-50 border-emerald-200 text-emerald-900",
    warning: "bg-amber-50 border-amber-200 text-amber-900",
  };
  return <div role={tone === "error" ? "alert" : "status"} className={clsx("rounded-xl border px-4 py-3 text-sm", tones[tone], className)}>{children}</div>;
}

export function PageTitle({ eyebrow, title, subtitle, className }: { eyebrow?: string; title: string; subtitle?: ReactNode; className?: string }) {
  return (
    <header className={clsx("mb-6", className)}>
      {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-gold">{eyebrow}</p>}
      <h1 className="text-3xl font-semibold text-ink sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-2 text-ink/70">{subtitle}</p>}
    </header>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-nude-dark p-8 text-center text-sm text-ink/60">{children}</div>;
}
