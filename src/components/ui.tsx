import { ReactNode } from "react";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-200 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-500 mt-1">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "input-dark";

export function Button({
  children, onClick, variant = "primary", type = "button", disabled, className = "", small,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
  small?: boolean;
}) {
  const base = small ? "px-3 py-1.5 text-sm" : "px-5 py-2.5 text-sm";
  const variants: Record<string, string> = {
    primary: "btn-gold font-semibold",
    secondary:
      "bg-white/5 text-slate-200 border border-gold-500/25 hover:bg-white/10 hover:border-gold-500/45 " +
      "focus:ring-2 focus:ring-gold-500/40",
    danger: "btn-crimson font-semibold",
    ghost: "text-slate-300 hover:bg-white/10 focus:ring-2 focus:ring-gold-500/30",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${base} rounded-lg transition focus:outline-none focus:ring-2 focus:ring-offset-0
        disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: string }) {
  const tones: Record<string, string> = {
    slate: "bg-white/10 text-slate-300 border border-white/10",
    green: "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
    red: "bg-red-500/15 text-red-300 border border-red-500/30",
    amber: "bg-amber-500/15 text-amber-300 border border-amber-500/30",
    blue: "bg-sky-500/15 text-sky-300 border border-sky-500/30",
    gold: "bg-gold-500/15 text-gold-soft border border-gold-500/40",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${tones[tone] ?? tones.slate}`}>
      {children}
    </span>
  );
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="w-9 h-9 border-[3px] border-gold-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="card-premium text-center py-12 px-4">
      <p className="text-gold font-semibold">{title}</p>
      <p className="text-slate-400 text-sm mt-1 max-w-md mx-auto">{message}</p>
    </div>
  );
}

export function StatCard({ label, value, icon, tone = "gold" }: { label: string; value: ReactNode; icon?: ReactNode; tone?: string }) {
  const tones: Record<string, string> = {
    gold: "bg-gold-500/15 text-gold-soft border-gold-500/30",
    blue: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    red: "bg-red-500/15 text-red-300 border-red-500/30",
    green: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  };
  return (
    <div className="card-premium p-5 flex items-center gap-4">
      {icon && <div className={`w-11 h-11 rounded-lg flex items-center justify-center border ${tones[tone] ?? tones.gold}`}>{icon}</div>}
      <div className="min-w-0">
        <p className="text-xs text-slate-400 uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-bold text-white truncate">{value}</p>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className={`bg-panel border border-gold-500/25 rounded-2xl shadow-2xl w-full ${wide ? "max-w-3xl" : "max-w-lg"} max-h-[90vh] overflow-y-auto animate-fade-up`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gold-500/15 sticky top-0 bg-ink-900/95 backdrop-blur rounded-t-2xl z-10">
          <h3 className="font-semibold text-white">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-gold transition p-1">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
