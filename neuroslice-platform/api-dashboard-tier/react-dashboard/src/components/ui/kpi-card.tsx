import type { ReactNode } from "react";
import { ArrowUpRight, Minus } from "lucide-react";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_SURFACE = "rgba(36,31,27,0.72)";
const C_BORDER  = "rgba(255,255,255,0.06)";
const C_MUTED   = "#998F82";
const C_INK     = "#EBE0DA";

const iconBg: Record<string, string> = {
  accent:  "bg-amber-400/10 text-amber-300",
  warning: "bg-orange-400/10 text-orange-300",
  danger:  "bg-red-400/10 text-red-300",
  neutral: "bg-white/5 text-white/40",
};

export function KpiCard({
  title,
  value,
  subtitle,
  icon,
  eyebrow,
  tone = "neutral",
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: ReactNode;
  eyebrow?: string;
  tone?: "neutral" | "accent" | "warning" | "danger";
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-6 flex flex-col justify-between"
      style={{ background: C_SURFACE, borderColor: C_BORDER }}
    >
      {/* top gradient line */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />

      <div className="flex items-start justify-between gap-3">
        <div className="space-y-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.28em]" style={{ color: C_MUTED }}>
              {eyebrow ?? "Live telemetry"}
            </p>
            <p className="mt-2 text-sm" style={{ color: C_MUTED }}>{title}</p>
          </div>
          <p className="text-3xl font-semibold" style={{ color: C_INK }}>{value}</p>
          <p className="text-sm" style={{ color: C_MUTED }}>{subtitle}</p>
        </div>
        <div className={`rounded-2xl p-3 ${iconBg[tone]}`}>
          {icon}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2 text-[10px] uppercase tracking-[0.24em]" style={{ color: C_MUTED }}>
        {tone === "danger" ? <Minus size={14} /> : <ArrowUpRight size={14} />}
        Operations ready
      </div>
    </div>
  );
}
