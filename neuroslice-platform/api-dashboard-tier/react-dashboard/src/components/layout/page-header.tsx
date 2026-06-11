import type { ReactNode } from "react";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY   = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_BORDER    = "rgba(255,255,255,0.06)";
const C_MUTED     = "#998F82";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div
      className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between"
      style={{ borderColor: C_BORDER }}
    >
      <div className="max-w-3xl">
        <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: C_SECONDARY }}>
          {eyebrow ?? "NeuroSlice Tunisia"}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl" style={{ color: C_PRIMARY }}>
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 md:text-base" style={{ color: C_MUTED }}>
          {description}
        </p>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-3">{actions}</div>
      ) : null}
    </div>
  );
}
