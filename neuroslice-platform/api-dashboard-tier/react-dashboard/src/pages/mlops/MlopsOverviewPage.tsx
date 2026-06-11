import { useQuery } from "@tanstack/react-query";
import { Activity, CheckCircle2, AlertTriangle, Database, Layers } from "lucide-react";

import { getMlopsOverview } from "@/api/mlopsApi";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { usePageTitle } from "@/hooks/usePageTitle";
import { healthClassName, healthLabel } from "./mlopsHelpers";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY   = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE   = "rgba(36,31,27,0.72)";
const C_BORDER    = "rgba(255,255,255,0.06)";
const C_MUTED     = "#998F82";
const C_INK       = "#EBE0DA";

export function MlopsOverviewPage() {
  usePageTitle("MLOps - Overview");

  const overviewQuery = useQuery({ queryKey: ["mlops", "overview"], queryFn: getMlopsOverview });

  if (overviewQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400/20 border-t-amber-400" />
          <p className="text-sm" style={{ color: C_MUTED }}>Loading MLOps overview…</p>
        </div>
      </div>
    );
  }

  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <EmptyState
        title="MLOps unavailable"
        description="Unable to contact the dashboard backend for MLOps data."
      />
    );
  }

  const data = overviewQuery.data;

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Promoted models"
          value={String(data.promoted_models_count)}
          subtitle="Directories under models/promoted/*/current"
          icon={<Layers size={20} />}
          tone="accent"
        />
        <KpiCard
          title="Quality gate: pass"
          value={String(data.models_with_pass_gate)}
          subtitle="Runs above the threshold"
          icon={<CheckCircle2 size={20} />}
          tone="accent"
        />
        <KpiCard
          title="Quality gate: fail"
          value={String(data.models_with_fail_gate)}
          subtitle="Runs below the threshold"
          icon={<AlertTriangle size={20} />}
          tone={data.models_with_fail_gate > 0 ? "warning" : "neutral"}
        />
        <KpiCard
          title="Pending runs"
          value={String(data.pending_runs)}
          subtitle="Promotion not finalized"
          icon={<Activity size={20} />}
          tone={data.pending_runs > 0 ? "warning" : "neutral"}
        />
      </section>

      {/* Data sources */}
      <div
        className="relative overflow-hidden rounded-2xl border p-6"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-semibold" style={{ color: C_INK }}>Data sources</h3>
            <p className="mt-1 text-sm" style={{ color: C_MUTED }}>
              MLOps integration status on the dashboard-backend side.
            </p>
          </div>
          <Database size={20} style={{ color: C_PRIMARY }} />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {Object.entries(data.sources).map(([key, value]) => (
            <div
              key={key}
              className="rounded-2xl border p-4"
              style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
            >
              <div className="text-xs uppercase tracking-[0.22em]" style={{ color: C_MUTED }}>{key}</div>
              <div className="mt-1 text-sm" style={{ color: C_INK }}>{value}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 text-xs" style={{ color: C_MUTED }}>
          Last snapshot: {data.generated_at ?? "unavailable"}
        </div>
      </div>

      {/* Promoted models table */}
      <div
        className="relative overflow-hidden rounded-2xl border p-6"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
        <h3 className="text-base font-semibold mb-2" style={{ color: C_INK }}>Promoted models</h3>
        <p className="text-sm mb-5" style={{ color: C_MUTED }}>
          Summary of metadata read from models/promoted/*/current/metadata.json.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[11px] uppercase tracking-[0.22em]" style={{ color: C_MUTED }}>
              <tr>
                <th className="pb-3 pr-4">Deployment</th>
                <th className="pb-3 pr-4">Model</th>
                <th className="pb-3 pr-4">Version</th>
                <th className="pb-3 pr-4">Framework</th>
                <th className="pb-3 pr-4">Health</th>
                <th className="pb-3 pr-4">Updated</th>
              </tr>
            </thead>
            <tbody style={{ color: C_INK }}>
              {data.promoted_models.map((row) => (
                <tr key={row.deployment_name} className="border-t" style={{ borderColor: C_BORDER }}>
                  <td className="py-3 pr-4">{row.deployment_name}</td>
                  <td className="py-3 pr-4">{row.promoted?.model_name ?? row.registry?.model_name ?? "-"}</td>
                  <td className="py-3 pr-4">{row.promoted?.version ?? row.registry?.version ?? "-"}</td>
                  <td className="py-3 pr-4">{row.promoted?.framework ?? row.registry?.framework ?? "-"}</td>
                  <td className="py-3 pr-4">
                    <span className={healthClassName(row.health)}>{healthLabel(row.health)}</span>
                  </td>
                  <td className="py-3 pr-4" style={{ color: C_MUTED }}>{row.promoted?.updated_at ?? "-"}</td>
                </tr>
              ))}
              {data.promoted_models.length === 0 && (
                <tr>
                  <td className="py-6 text-center" colSpan={6} style={{ color: C_MUTED }}>
                    No promoted model is currently available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
