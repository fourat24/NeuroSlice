import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, Gauge, RefreshCcw, ShieldAlert, Waves } from "lucide-react";

import { useAuth } from "@/hooks/useAuth";

import { getNationalDashboard } from "@/api/dashboardApi";
import { getPredictions, runPrediction } from "@/api/predictionApi";
import { PredictionsTable } from "@/components/tables/predictions-table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatNumber, formatPercent } from "@/lib/format";
import type { PredictionResponse } from "@/types/prediction";
import type { RiskLevel } from "@/types/shared";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY   = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE   = "rgba(36,31,27,0.72)";
const C_BORDER    = "rgba(255,255,255,0.06)";
const C_MUTED     = "#998F82";
const C_INK       = "#EBE0DA";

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

type PredictionTab = "sla" | "congestion" | "anomaly";

function sortPredictions(items: PredictionResponse[], tab: PredictionTab) {
  const copied = [...items];
  if (tab === "sla") {
    return copied.sort((left, right) => left.sla_score - right.sla_score);
  }
  if (tab === "congestion") {
    return copied.sort((left, right) => right.congestion_score - left.congestion_score);
  }
  return copied.sort((left, right) => right.anomaly_score - left.anomaly_score);
}

export function PredictionsCenterPage() {
  usePageTitle("Simple predictions");

  const { user } = useAuth();
  const canRunPredictions = user?.role === "ADMIN" || user?.role === "NETWORK_MANAGER";

  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [region, setRegion] = useState("");
  const [risk, setRisk] = useState<"" | RiskLevel>("");
  const [activeTab, setActiveTab] = useState<PredictionTab>("sla");

  const predictionsQuery = useQuery({
    queryKey: ["predictions", { page, region, risk }],
    queryFn: () =>
      getPredictions({
        page,
        pageSize: 20,
        region: region || undefined,
        risk: risk || undefined,
      }),
  });

  const regionsQuery = useQuery({
    queryKey: ["dashboard", "national", "prediction-regions"],
    queryFn: getNationalDashboard,
  });

  const runMutation = useMutation({
    mutationFn: runPrediction,
    onSuccess: async () => {
      setMessage("Prediction rerun successfully.");
      await queryClient.invalidateQueries({ queryKey: ["predictions"] });
      await queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
    onError: () => {
      setMessage("Rerun failed. Check the central service.");
    },
  });

  const orderedPredictions = useMemo(() => {
    return sortPredictions(predictionsQuery.data?.items ?? [], activeTab);
  }, [predictionsQuery.data?.items, activeTab]);

  const stats = useMemo(() => {
    const items = predictionsQuery.data?.items ?? [];
    const average = (selector: (item: PredictionResponse) => number) =>
      items.reduce((sum, item) => sum + selector(item), 0) / (items.length || 1);
    return {
      avgSla: average((item) => item.sla_score),
      avgCongestion: average((item) => item.congestion_score),
      avgAnomaly: average((item) => item.anomaly_score),
      highRiskCount: items.filter((item) => item.risk_level === "HIGH" || item.risk_level === "CRITICAL").length,
    };
  }, [predictionsQuery.data?.items]);

  if (predictionsQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400/20 border-t-amber-400" />
          <p className="text-sm" style={{ color: C_MUTED }}>Loading predictions…</p>
        </div>
      </div>
    );
  }

  if (predictionsQuery.isError) {
    return (
      <EmptyState
        title="Predictions unavailable"
        description="Unable to contact the central service to fetch scores."
      />
    );
  }

  const tabs = [
    { key: "sla", label: "SLA", icon: Gauge },
    { key: "congestion", label: "Congestion", icon: Waves },
    { key: "anomaly", label: "Anomalies", icon: ShieldAlert },
  ] as const;

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <div
        className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between"
        style={{ borderColor: C_BORDER }}
      >
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: C_SECONDARY }}>
            Predictive monitoring
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>
            Simple predictions
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: C_MUTED }}>
            Quick view of automatic scores to help the operator prioritize sessions to monitor.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={region} onChange={(event) => setRegion(event.target.value)}>
            <option value="">All regions</option>
            {regionsQuery.data?.regions.map((item) => (
              <option key={item.region_id} value={item.code}>
                {item.name}
              </option>
            ))}
          </Select>
          <Select value={risk} onChange={(event) => setRisk(event.target.value as "" | RiskLevel)}>
            <option value="">All risks</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </Select>
          <Button variant="secondary" onClick={() => void predictionsQuery.refetch()}>
            <RefreshCcw size={16} />
            Refresh
          </Button>
        </div>
      </div>

      {/* ── Tab selector ── */}
      <div className="flex flex-wrap gap-3">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className="inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm transition"
            style={
              activeTab === tab.key
                ? { borderColor: C_PRIMARY, background: "rgba(229,195,142,0.12)", color: C_PRIMARY }
                : { borderColor: C_BORDER, background: "rgba(255,255,255,0.02)", color: C_MUTED }
            }
            onClick={() => setActiveTab(tab.key)}
            type="button"
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Message banner ── */}
      {message && (
        <div
          className="rounded-2xl border px-4 py-3 text-sm"
          style={{ borderColor: "rgba(229,195,142,0.2)", background: "rgba(229,195,142,0.06)", color: C_INK }}
        >
          {message}
        </div>
      )}

      {/* ── KPI row ── */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Average SLA"
          value={formatPercent(stats.avgSla * 100)}
          sub="On the current page"
          icon={<Gauge size={20} />}
          tone="accent"
        />
        <StatCard
          label="Average congestion"
          value={formatPercent(stats.avgCongestion * 100)}
          sub="Loaded sessions"
          icon={<Waves size={20} />}
          tone={stats.avgCongestion >= 0.6 ? "warning" : "neutral"}
        />
        <StatCard
          label="Average anomaly"
          value={formatPercent(stats.avgAnomaly * 100)}
          sub="Loaded sessions"
          icon={<ShieldAlert size={20} />}
          tone={stats.avgAnomaly >= 0.6 ? "danger" : "neutral"}
        />
        <StatCard
          label="Sessions high risk"
          value={formatNumber(stats.highRiskCount)}
          sub="Critical or high scores"
          icon={<BarChart3 size={20} />}
          tone={stats.highRiskCount > 0 ? "danger" : "accent"}
        />
      </section>

      {orderedPredictions.length ? (
        <>
          <section className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
            <PredictionsTable
              predictions={orderedPredictions}
              onRun={(sessionId) => {
                setMessage(null);
                runMutation.mutate(sessionId);
              }}
              isRunning={runMutation.isPending}
              canRun={canRunPredictions}
            />

            {/* Priority focus */}
            <div
              className="relative overflow-hidden rounded-2xl border p-6"
              style={{ background: C_SURFACE, borderColor: C_BORDER }}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
              <div className="mb-5">
                <h3 className="text-base font-semibold" style={{ color: C_INK }}>Priority focus</h3>
                <p className="mt-1 text-xs" style={{ color: C_MUTED }}>
                  Most important sessions based on the active tab.
                </p>
              </div>
              <div className="space-y-3">
                {orderedPredictions.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border p-4"
                    style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
                  >
                    <div className="text-sm font-medium" style={{ color: C_INK }}>{item.session_code}</div>
                    <div className="mt-1 text-xs" style={{ color: C_MUTED }}>{item.region.name}</div>
                    <div className="mt-3 text-sm" style={{ color: C_INK }}>
                      {activeTab === "sla" ? "SLA " : activeTab === "congestion" ? "Congestion " : "Anomaly "}
                      {activeTab === "sla"
                        ? formatPercent(item.sla_score * 100)
                        : activeTab === "congestion"
                          ? formatPercent(item.congestion_score * 100)
                          : formatPercent(item.anomaly_score * 100)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Pagination */}
          <div
            className="relative overflow-hidden rounded-2xl border flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between"
            style={{ background: C_SURFACE, borderColor: C_BORDER }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
            <div className="text-sm" style={{ color: C_MUTED }}>
              Page {predictionsQuery.data?.pagination.page} / {predictionsQuery.data?.pagination.total_pages} ·{" "}
              {formatNumber(predictionsQuery.data?.pagination.total ?? 0)} total predictions
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={page >= (predictionsQuery.data?.pagination.total_pages ?? 1)}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          title="No prediction"
          description="No record matches the active filters."
        />
      )}
    </div>
  );
}
