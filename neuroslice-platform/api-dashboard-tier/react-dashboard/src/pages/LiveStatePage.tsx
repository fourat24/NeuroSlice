import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, RadioTower, ShieldAlert, Cpu, HeartPulse } from "lucide-react";

import { liveApi } from "@/api/liveApi";
import { EmptyState } from "@/components/ui/empty-state";
import { usePageTitle } from "@/hooks/usePageTitle";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY   = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE   = "rgba(36,31,27,0.72)";
const C_BORDER    = "rgba(255,255,255,0.06)";
const C_MUTED     = "#998F82";
const C_INK       = "#EBE0DA";

/* ─── tone helpers ─── */
const iconBg: Record<string, string> = {
  accent:  "bg-amber-400/10 text-amber-300",
  warning: "bg-orange-400/10 text-orange-300",
  danger:  "bg-red-400/10 text-red-300",
  neutral: "bg-white/5 text-white/40",
};

function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  tone?: "accent" | "warning" | "danger" | "neutral";
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-6 flex flex-col justify-between"
      style={{ background: C_SURFACE, borderColor: C_BORDER }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-widest" style={{ color: C_MUTED }}>{label}</p>
          <p className="mt-3 text-3xl font-semibold" style={{ color: C_INK }}>{value}</p>
          <p className="mt-1 text-xs" style={{ color: C_MUTED }}>{sub}</p>
        </div>
        <div className={`rounded-2xl p-3 ${iconBg[tone]}`}>{icon}</div>
      </div>
    </div>
  );
}

export function LiveStatePage() {
  usePageTitle("Live State Store");

  const { data: overview, isLoading: isOverviewLoading, isError: isOverviewError } = useQuery({
    queryKey: ["live", "overview"],
    queryFn: liveApi.getOverview,
    refetchInterval: 3000,
  });

  const { data: entitiesData, isLoading: isEntitiesLoading } = useQuery({
    queryKey: ["live", "entities"],
    queryFn: () => liveApi.getEntities(100),
    refetchInterval: 3000,
  });

  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);

  const { data: aiopsData, isLoading: isAiopsLoading } = useQuery({
    queryKey: ["live", "aiops", selectedEntityId],
    queryFn: () => liveApi.getEntityAiops(selectedEntityId!),
    enabled: !!selectedEntityId,
    refetchInterval: 3000,
  });

  if (isOverviewLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400/20 border-t-amber-400" />
          <p className="text-sm" style={{ color: C_MUTED }}>Loading Live State…</p>
        </div>
      </div>
    );
  }

  if (isOverviewError || !overview) {
    return (
      <EmptyState
        title="Live State unavailable"
        description="The Redis Live State Store is not accessible. Check the BFF API logs."
      />
    );
  }

  const entities = entitiesData?.items ?? [];

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <div
        className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between"
        style={{ borderColor: C_BORDER }}
      >
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: C_SECONDARY }}>
            Network Live State
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>
            Live State Store
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: C_MUTED }}>
            Real-time tracking of all active entities connected via Redis Streams, normalizer and AIOps.
          </p>
        </div>
        <span
          className="flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium self-start"
          style={{ borderColor: "rgba(52,211,153,0.3)", background: "rgba(52,211,153,0.08)", color: "#86efac" }}
        >
          <span className="h-1.5 w-1.5 rounded-full animate-pulse bg-emerald-400" />
          Live · 3s refresh
        </span>
      </div>

      {/* ── KPI row ── */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Entities"
          value={String(overview.total_entities)}
          sub="Active entities in the Live State"
          icon={<RadioTower size={20} />}
          tone="accent"
        />
        <StatCard
          label="Unhealthy Entities"
          value={String(overview.unhealthy_entities_count)}
          sub="Entities with Health Score < 0.6"
          icon={<HeartPulse size={20} />}
          tone={overview.unhealthy_entities_count > 0 ? "danger" : "neutral"}
        />
        <StatCard
          label="Active Faults"
          value={String(overview.active_faults_count)}
          sub="Currently injected alarms"
          icon={<AlertTriangle size={20} />}
          tone={overview.active_faults_count > 0 ? "warning" : "neutral"}
        />
        <StatCard
          label="Congestion Risks"
          value={String(overview.congestion_alerts_count)}
          sub="AIOps congestion anomalies"
          icon={<Activity size={20} />}
          tone={overview.congestion_alerts_count > 0 ? "danger" : "neutral"}
        />
        <StatCard
          label="SLA at Risk"
          value={String(overview.sla_risk_count)}
          sub="Predictions de degradation SLA"
          icon={<ShieldAlert size={20} />}
          tone={overview.sla_risk_count > 0 ? "warning" : "neutral"}
        />
        <StatCard
          label="Mismatch Slices"
          value={String(overview.slice_mismatch_count)}
          sub="Violations type de Slices"
          icon={<Cpu size={20} />}
          tone={overview.slice_mismatch_count > 0 ? "danger" : "neutral"}
        />
      </section>

      {/* ── Latest AIOps Events ── */}
      {overview.latest_aiops_events.length > 0 && (
        <section
          className="relative overflow-hidden rounded-2xl border p-6"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          <h3 className="mb-5 text-base font-semibold" style={{ color: C_INK }}>Latest AIOps Events</h3>
          <div className="space-y-3">
            {overview.latest_aiops_events.slice(0, 3).map((ev: any, idx: number) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
                style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
              >
                <span style={{ color: C_INK }} className="font-medium">
                  {ev.entityId} <span style={{ color: C_MUTED }}>({ev.entityType})</span>
                </span>
                <span style={{ color: C_MUTED }}>Prediction: <span style={{ color: C_INK }}>{ev.prediction}</span></span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-xs ${
                    ev.severity > 2
                      ? "bg-red-400/10 text-red-300 border-red-400/25"
                      : "bg-orange-400/10 text-orange-300 border-orange-400/25"
                  }`}
                >
                  Severity: {ev.severity}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Entities Table + Detail Panel ── */}
      <section className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* Entities Table */}
        <div
          className="relative overflow-hidden rounded-2xl border flex flex-col h-[500px]"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          <div className="border-b p-5" style={{ borderColor: C_BORDER }}>
            <h3 className="text-base font-semibold" style={{ color: C_INK }}>Network Entities (Live)</h3>
          </div>
          <div className="flex-1 overflow-auto p-5">
            {isEntitiesLoading ? (
              <div className="text-sm" style={{ color: C_MUTED }}>Loading entities…</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead
                  className="sticky top-0 z-10 backdrop-blur text-[11px] uppercase tracking-widest border-b"
                  style={{ background: "rgba(28,23,18,0.85)", borderColor: C_BORDER, color: C_MUTED }}
                >
                  <tr>
                    <th className="pb-3 font-medium">Entity ID</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium">Domain</th>
                    <th className="pb-3 font-medium">Health</th>
                    <th className="pb-3 font-medium">Congestion</th>
                  </tr>
                </thead>
                <tbody>
                  {entities.map((item: any) => (
                    <tr
                      key={item.entityId}
                      className={`cursor-pointer transition-colors border-b ${
                        selectedEntityId === item.entityId
                          ? "border-l-2 border-amber-400"
                          : ""
                      }`}
                      style={{
                        borderColor: C_BORDER,
                        background: selectedEntityId === item.entityId
                          ? "rgba(229,195,142,0.06)"
                          : undefined,
                      }}
                      onClick={() => setSelectedEntityId(item.entityId)}
                    >
                      <td className="py-3 font-medium" style={{ color: C_INK }}>{item.entityId}</td>
                      <td className="py-3" style={{ color: C_MUTED }}>{item.entityType}</td>
                      <td className="py-3" style={{ color: C_MUTED }}>{item.domain}</td>
                      <td className="py-3" style={{ color: C_INK }}>{item.healthScore?.toFixed(2)}</td>
                      <td className="py-3" style={{ color: C_INK }}>{item.congestionScore?.toFixed(2)}</td>
                    </tr>
                  ))}
                  {entities.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-sm" style={{ color: C_MUTED }}>
                        No data available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Entity Detail Panel */}
        <div
          className="relative overflow-hidden rounded-2xl border h-[500px] overflow-auto p-6"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          {selectedEntityId ? (
            <div className="space-y-6">
              <div>
                <p className="text-[11px] uppercase tracking-widest" style={{ color: C_MUTED }}>Live AIOps states</p>
                <h3 className="mt-2 text-lg font-semibold" style={{ color: C_INK }}>
                  Details: {selectedEntityId}
                </h3>
              </div>

              {isAiopsLoading ? (
                <div className="text-sm" style={{ color: C_MUTED }}>Retrieving metrics…</div>
              ) : (
                <div className="space-y-4">
                  {/* Congestion */}
                  <div
                    className="rounded-2xl border p-4"
                    style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
                  >
                    <h4 className="text-sm font-medium mb-3" style={{ color: C_INK }}>Congestion Detector</h4>
                    {aiopsData?.congestion ? (
                      <div className="space-y-1 text-sm" style={{ color: C_MUTED }}>
                        <div>Prediction: <span style={{ color: C_INK }}>{aiopsData.congestion.prediction}</span></div>
                        <div>Score: {aiopsData.congestion.score?.toFixed(4)}</div>
                        <div>Model: {aiopsData.congestion.modelName} (v{aiopsData.congestion.modelVersion})</div>
                      </div>
                    ) : (
                      <div className="text-sm" style={{ color: C_MUTED }}>No data yet</div>
                    )}
                  </div>

                  {/* SLA */}
                  <div
                    className="rounded-2xl border p-4"
                    style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
                  >
                    <h4 className="text-sm font-medium mb-3" style={{ color: C_INK }}>SLA Assurance</h4>
                    {aiopsData?.sla ? (
                      <div className="space-y-1 text-sm" style={{ color: C_MUTED }}>
                        <div>Prediction: <span style={{ color: C_INK }}>{aiopsData.sla.prediction}</span></div>
                        <div>Score (Risk): {aiopsData.sla.score?.toFixed(4)}</div>
                        <div>Model: {aiopsData.sla.modelName}</div>
                      </div>
                    ) : (
                      <div className="text-sm" style={{ color: C_MUTED }}>No data yet</div>
                    )}
                  </div>

                  {/* Slice Classifier */}
                  <div
                    className="rounded-2xl border p-4"
                    style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
                  >
                    <h4 className="text-sm font-medium mb-3" style={{ color: C_INK }}>Slice Classifier</h4>
                    {aiopsData?.slice_classification ? (
                      <div className="space-y-1 text-sm" style={{ color: C_MUTED }}>
                        <div>
                          Predicted Type:{" "}
                          <span style={{ color: C_INK }}>{aiopsData.slice_classification.prediction}</span>
                        </div>
                        <div>Confidence: {aiopsData.slice_classification.confidence?.toFixed(4)}</div>
                        <div>
                          Mismatch:{" "}
                          {aiopsData.slice_classification.details?.mismatch ? (
                            <span className="text-red-300">Yes</span>
                          ) : (
                            "No"
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm" style={{ color: C_MUTED }}>No data yet</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <Activity className="mx-auto mb-4 h-10 w-10" style={{ color: C_MUTED }} />
              <h3 className="text-base font-medium" style={{ color: C_INK }}>Select an entity</h3>
              <p className="mt-2 text-sm max-w-[200px]" style={{ color: C_MUTED }}>
                Click on a table row to view AIOps data.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
