import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Gauge,
  Network,
  RadioTower,
  ShieldAlert,
  TrendingUp,
  CheckCircle,
  Minus,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { getNationalDashboard, getNationalSlaTrend, getNationalSliceDistribution } from "@/api/dashboardApi";
import { liveApi } from "@/api/liveApi";
import { TunisiaNetworkMap } from "@/components/layout/tunisia-network-map";
import { EmptyState } from "@/components/ui/empty-state";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatDate, formatNumber, formatPercent, truncateText } from "@/lib/format";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE = "rgba(36,31,27,0.72)";
const C_BORDER = "rgba(255,255,255,0.06)";
const SLICE_COLORS = [C_PRIMARY, C_SECONDARY, "#D4C5B9", "#F1E1D5", "#684F25"];

const tooltipStyle = {
  background: "#1C1712",
  border: "1px solid rgba(229,195,142,0.18)",
  borderRadius: 14,
  color: "#EBE0DA",
  fontSize: 13,
};

/* ─── helpers ─── */
interface LiveEntity {
  entityId?: string;
  entityType?: string;
  domain?: string;
  sliceId?: string;
  sliceType?: string;
  healthScore?: number;
  congestionScore?: number;
  severity?: string | number;
  kpis?: Record<string, unknown> | string;
  lastUpdated?: string;
  timestamp?: string;
  [key: string]: unknown;
}

function asNumber(value: unknown, fallback = 0) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function parseKpis(raw: LiveEntity["kpis"]) {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === "object" && parsed !== null ? parsed as Record<string, unknown> : {};
    } catch { return {}; }
  }
  return raw;
}

function severityWeight(value: unknown) {
  const text = String(value ?? "").toLowerCase();
  if (text === "critical") return 35;
  if (text === "high") return 28;
  if (text === "medium") return 18;
  if (text === "low") return 8;
  return asNumber(value) * 10;
}

function healthTone(v: number) {
  if (v < 60) return "danger";
  if (v < 80) return "warning";
  return "accent";
}

function riskTone(v: number) {
  if (v >= 80) return "danger";
  if (v >= 60) return "warning";
  return "accent";
}

const toneBadge: Record<string, string> = {
  accent:  "bg-amber-400/10 text-amber-300 border-amber-400/25",
  warning: "bg-orange-400/10 text-orange-300 border-orange-400/25",
  danger:  "bg-red-400/10  text-red-300  border-red-400/25",
  neutral: "bg-white/5 text-white/50 border-white/10",
};

/* ─── small UI atoms ─── */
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
  const iconBg: Record<string, string> = {
    accent:  "bg-amber-400/10 text-amber-300",
    warning: "bg-orange-400/10 text-orange-300",
    danger:  "bg-red-400/10 text-red-300",
    neutral: "bg-white/5 text-white/40",
  };
  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-6 flex flex-col justify-between"
      style={{ background: C_SURFACE, borderColor: C_BORDER }}
    >
      {/* faint top gradient line */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-widest" style={{ color: "#998F82" }}>
            {label}
          </p>
          <p className="mt-3 text-3xl font-semibold" style={{ color: "#EBE0DA" }}>
            {value}
          </p>
          <p className="mt-1 text-xs" style={{ color: "#998F82" }}>
            {sub}
          </p>
        </div>
        <div className={`rounded-2xl p-3 ${iconBg[tone]}`}>{icon}</div>
      </div>
    </div>
  );
}

/* ─── page ─── */
export function NationalDashboardPage() {
  usePageTitle("National Dashboard");
  const navigate = useNavigate();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard", "national"],
    queryFn: getNationalDashboard,
    staleTime: 60_000,
  });

  const liveOverviewQuery = useQuery({
    queryKey: ["live", "overview", "national-dashboard"],
    queryFn: liveApi.getOverview,
    refetchInterval: 3000,
  });

  const liveEntitiesQuery = useQuery({
    queryKey: ["live", "entities", "national-dashboard"],
    queryFn: () => liveApi.getEntities(500),
    refetchInterval: 3000,
  });

  const liveEntities = useMemo<LiveEntity[]>(() => {
    return (liveEntitiesQuery.data?.items ?? []).filter((item: LiveEntity) => Boolean(item.entityId));
  }, [liveEntitiesQuery.data?.items]);

  const liveNetworkStats = useMemo(() => {
    const healthValues = liveEntities.map((item) => asNumber(item.healthScore, 1));
    const congestionValues = liveEntities.map((item) => asNumber(item.congestionScore, 0));
    const average = (items: number[]) =>
      items.length ? items.reduce((s, x) => s + x, 0) / items.length : 0;
    return {
      healthPercent: average(healthValues) * 100,
      congestionPercent: average(congestionValues) * 100,
      degradedEntities: liveEntities.filter((item) => asNumber(item.healthScore, 1) < 0.6).length,
    };
  }, [liveEntities]);

  const topRiskEntities = useMemo(() => {
    return liveEntities
      .map((entity) => {
        const kpis = parseKpis(entity.kpis);
        const health = asNumber(entity.healthScore, 1);
        const congestion = asNumber(entity.congestionScore, 0);
        const packetLoss = asNumber(kpis.packetLossPct);
        const rbUtilization = asNumber(kpis.rbUtilizationPct);
        const latency = asNumber(kpis.latencyMs ?? kpis.forwardingLatencyMs);
        const riskScore = Math.round(
          Math.max(0, 1 - health) * 100
          + congestion * 80
          + packetLoss * 8
          + Math.max(0, rbUtilization - 80) * 1.5
          + Math.max(0, latency - 20) * 1.2
          + severityWeight(entity.severity),
        );
        const reasons = [
          health < 0.6 ? `health ${formatPercent(health * 100, 0)}` : null,
          congestion > 0.7 ? `congestion ${formatPercent(congestion * 100, 0)}` : null,
          packetLoss >= 1 ? `loss ${packetLoss.toFixed(2)}%` : null,
          rbUtilization >= 90 ? `RB ${formatPercent(rbUtilization, 0)}` : null,
          latency >= 30 ? `${latency.toFixed(1)} ms` : null,
        ].filter((item): item is string => Boolean(item));
        return { entity, health, congestion, packetLoss, rbUtilization, latency, riskScore, reasons };
      })
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 5);
  }, [liveEntities]);

  const slaTrendQuery = useQuery({
    queryKey: ["dashboard", "national", "sla-trend"],
    queryFn: getNationalSlaTrend,
    staleTime: 60_000,
    retry: false,
  });

  const sliceDistributionQuery = useQuery({
    queryKey: ["dashboard", "national", "slice-distribution"],
    queryFn: getNationalSliceDistribution,
    staleTime: 60_000,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400/20 border-t-amber-400" />
          <p className="text-sm" style={{ color: "#998F82" }}>Loading national dashboard…</p>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        title="Dashboard unavailable"
        description="Dashboard data is currently unavailable. You can refresh the page."
      />
    );
  }

  const { overview, regions } = data;
  const liveOverview = liveOverviewQuery.data;
  const networkHealth = liveNetworkStats.healthPercent || overview.sla_national_percent;
  const networkCongestion = liveNetworkStats.congestionPercent || overview.congestion_rate;
  const activeFaults = liveOverview?.active_faults_count ?? overview.active_alerts_count;
  const liveAiopsAlerts =
    (liveOverview?.congestion_alerts_count ?? 0)
    + (liveOverview?.sla_risk_count ?? 0)
    + (liveOverview?.slice_mismatch_count ?? 0);
  const mostRiskyEntity = topRiskEntities[0];
  const hasSlaTrend = Boolean(slaTrendQuery.data?.length);
  const hasSliceDistribution = Boolean(sliceDistributionQuery.data?.length);
  const liveMetricsActive = hasSlaTrend || hasSliceDistribution;
  const liveMetricsSyncing = slaTrendQuery.isFetching || sliceDistributionQuery.isFetching;

  /* region bar-chart data */
  const regionChartData = [...regions]
    .sort((a, b) => b.network_load - a.network_load)
    .map((r) => ({ name: r.code, load: r.network_load, congestion: r.congestion_rate }));

  /* slice donut data */
  const sliceData = sliceDistributionQuery.data ?? [];
  const totalSessions = sliceData.reduce((s, x) => s + x.sessions_count, 0);

  /* sla trend data */
  const slaTrendData = slaTrendQuery.data ?? [];

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <div className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: C_SECONDARY }}>NeuroSlice Tunisia</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>National Overview</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: "#998F82" }}>
            Real-time aggregated network performance and predictive SLA monitoring across all Tunisian regions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className="flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
            style={
              liveMetricsActive
                ? { borderColor: "rgba(52,211,153,0.3)", background: "rgba(52,211,153,0.08)", color: "#86efac" }
                : liveMetricsSyncing
                  ? { borderColor: "rgba(251,191,36,0.3)", background: "rgba(251,191,36,0.08)", color: "#fde68a" }
                  : { borderColor: "rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", color: "#fca5a5" }
            }
          >
            <span
              className="h-1.5 w-1.5 rounded-full animate-pulse"
              style={{ background: liveMetricsActive ? "#34d399" : liveMetricsSyncing ? "#fbbf24" : "#f87171" }}
            />
            {liveMetricsActive ? "Live Metrics Active" : liveMetricsSyncing ? "Live Metrics Syncing" : "Live Metrics Unavailable"}
          </span>
          <button
            className="rounded-2xl border px-4 py-2 text-sm transition hover:border-amber-400/30"
            style={{ borderColor: C_BORDER, background: C_SURFACE, color: "#EBE0DA" }}
            onClick={() => void refetch()}
            type="button"
          >
            Latest: {formatDate(overview.generated_at)}
          </button>
        </div>
      </div>

      {/* ── KPI row ── */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Active Sessions"
          value={formatNumber(liveOverview?.total_entities ?? liveEntities.length ?? overview.sessions_count)}
          sub={`${formatNumber(liveNetworkStats.degradedEntities)} degraded entities`}
          icon={<RadioTower size={20} />}
          tone="accent"
        />
        <StatCard
          label="Avg Network Load"
          value={formatPercent(networkCongestion)}
          sub="Live average congestion scores"
          icon={<Network size={20} />}
          tone={riskTone(networkCongestion)}
        />
        <StatCard
          label="Global SLA Score"
          value={formatPercent(networkHealth)}
          sub={activeFaults > 0 ? `${activeFaults} active faults` : "All systems within nominal range"}
          icon={activeFaults > 0 ? <AlertTriangle size={20} /> : <CheckCircle size={20} />}
          tone={healthTone(networkHealth)}
        />
        <StatCard
          label="Average Latency"
          value={`${overview.avg_latency_ms.toFixed(1)} ms`}
          sub="End-to-end performance signal"
          icon={<Gauge size={20} />}
          tone="neutral"
        />
        <StatCard
          label="Active Faults"
          value={formatNumber(activeFaults)}
          sub="Open incidents on the network"
          icon={<AlertTriangle size={20} />}
          tone={activeFaults > 0 ? "warning" : "neutral"}
        />
        <StatCard
          label="AIOps Alerts"
          value={formatNumber(liveAiopsAlerts || overview.anomalies_count)}
          sub="Congestion, SLA risk, and mismatch"
          icon={<ShieldAlert size={20} />}
          tone={(liveAiopsAlerts || overview.anomalies_count) > 0 ? "danger" : "neutral"}
        />
      </section>

      {/* ── Middle bento row ── */}
      <section className="grid gap-6 xl:grid-cols-3">
        {/* Network load by region – bar chart (spans 2 cols) */}
        <div
          className="relative overflow-hidden rounded-2xl border p-6 xl:col-span-2"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold" style={{ color: "#EBE0DA" }}>Network load by region</h3>
              <p className="mt-1 text-xs" style={{ color: "#998F82" }}>Live national split by Tunisian operational regions</p>
            </div>
            <div className="flex items-center gap-4 text-xs" style={{ color: "#998F82" }}>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: C_PRIMARY }} />
                Load %
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: "#f97316" }} />
                Congestion %
              </span>
            </div>
          </div>
          {regionChartData.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionChartData} barGap={6} barCategoryGap="30%">
                  <CartesianGrid stroke="rgba(229,195,142,0.07)" vertical={false} />
                  <XAxis dataKey="name" stroke="#998F82" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                  <YAxis stroke="#998F82" tickLine={false} axisLine={false} domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(229,195,142,0.05)" }} />
                  <Bar dataKey="load" name="Load %" fill={C_PRIMARY} radius={[6, 6, 0, 0]} fillOpacity={0.9} />
                  <Bar dataKey="congestion" name="Congestion %" fill="#f97316" radius={[6, 6, 0, 0]} fillOpacity={0.75} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm" style={{ color: "#998F82" }}>
              No region data available yet
            </div>
          )}
        </div>

        {/* Slice distribution – donut */}
        <div
          className="relative overflow-hidden rounded-2xl border p-6"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          <h3 className="mb-6 text-base font-semibold" style={{ color: "#EBE0DA" }}>Slice Distribution</h3>
          {sliceData.length ? (
            <>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sliceData}
                      dataKey="sessions_count"
                      nameKey="slice_type"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {sliceData.map((entry, i) => (
                        <Cell key={entry.slice_type} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 space-y-2">
                {sliceData.map((item, i) => (
                  <div key={item.slice_type} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2" style={{ color: "#EBE0DA" }}>
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ background: SLICE_COLORS[i % SLICE_COLORS.length] }}
                      />
                      {item.slice_type}
                    </span>
                    <span style={{ color: "#998F82" }}>
                      {totalSessions > 0
                        ? `${Math.round((item.sessions_count / totalSessions) * 100)}%`
                        : "—"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t text-center" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                <p className="text-xl font-semibold" style={{ color: "#EBE0DA" }}>{sliceData.length}</p>
                <p className="text-xs" style={{ color: "#998F82" }}>Active Slices</p>
              </div>
            </>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm" style={{ color: "#998F82" }}>
              No slice distribution data yet
            </div>
          )}
        </div>
      </section>

      {/* ── Tunisia map + top risk ── */}
      <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <TunisiaNetworkMap regions={regions} />

        {/* Top at-risk entities */}
        <div
          className="relative overflow-hidden rounded-2xl border p-6"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          <div className="mb-5">
            <h3 className="text-base font-semibold" style={{ color: "#EBE0DA" }}>Top at-risk entities</h3>
            <p className="mt-1 text-xs" style={{ color: "#998F82" }}>
              Entities with the most problematic signals: low health, congestion, packet loss, radio utilization, or latency.
            </p>
          </div>
          <div className="space-y-3">
            {topRiskEntities.map(({ entity, health, congestion, riskScore, reasons }) => (
              <button
                key={entity.entityId}
                className="w-full rounded-2xl border p-4 text-left transition hover:border-amber-400/30"
                style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
                type="button"
                onClick={() => navigate(`/dashboard/region/${encodeURIComponent(entity.entityId ?? "")}`)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium" style={{ color: "#EBE0DA" }}>{entity.entityId}</div>
                    <div className="mt-0.5 text-xs" style={{ color: "#998F82" }}>
                      {entity.domain ?? "unknown"} · {entity.entityType ?? "unknown"}
                      {entity.sliceType ? ` · ${entity.sliceType}` : ""}
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs ${toneBadge[riskScore > 50 ? "danger" : riskScore > 25 ? "warning" : "accent"]}`}
                  >
                    risk {riskScore}
                  </span>
                </div>
                <div className="mt-3 space-y-1.5">
                  <div className="flex justify-between text-xs" style={{ color: "#998F82" }}>
                    <span>Health</span>
                    <span>{formatPercent(health * 100, 0)}</span>
                  </div>
                  <div className="h-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                    <div
                      className="h-1.5 rounded-full bg-gradient-to-r from-amber-400 to-sky-400 transition-all"
                      style={{ width: `${Math.min(Math.max(health * 100, 0), 100)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs" style={{ color: "#998F82" }}>
                    <span>Congestion {formatPercent(congestion * 100, 0)}</span>
                    {reasons.length
                      ? reasons.map((r) => <span key={r}>{r}</span>)
                      : <span>standard monitoring</span>}
                  </div>
                </div>
              </button>
            ))}
            {!topRiskEntities.length ? (
              <div className="rounded-2xl border p-4 text-sm" style={{ borderColor: C_BORDER, color: "#998F82" }}>
                No live entity available for ranking. Dashboard remains available with existing national indicators.
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* ── SLA trend ── */}
      <section
        className="relative overflow-hidden rounded-2xl border p-6"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold" style={{ color: "#EBE0DA" }}>SLA Trend</h3>
            <p className="mt-1 text-xs" style={{ color: "#998F82" }}>
              {hasSlaTrend
                ? "Live feed from /metrics/sla-trend — InfluxDB via BFF."
                : "No SLA trend points returned for the current window. Verify telemetry flow and BFF connectivity."}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs" style={{ color: "#998F82" }}>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: "#4ec3ff" }} />
              SLA %
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: "#f59e0b" }} />
              Congestion %
            </span>
          </div>
        </div>
        {slaTrendData.length ? (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={slaTrendData}>
                <CartesianGrid stroke="rgba(229,195,142,0.07)" vertical={false} />
                <XAxis dataKey="label" stroke="#998F82" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <YAxis stroke="#998F82" tickLine={false} axisLine={false} domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="sla_percent" stroke="#4ec3ff" strokeWidth={2.5} dot={false} name="SLA %" />
                <Line type="monotone" dataKey="congestion_rate" stroke="#f59e0b" strokeWidth={2.5} dot={false} name="Congestion %" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-56 items-center justify-center text-sm" style={{ color: "#998F82" }}>
            No SLA trend data available yet
          </div>
        )}
      </section>

      {/* ── Operations summary ── */}
      <section
        className="relative overflow-hidden rounded-2xl border p-6"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
        <div className="mb-5">
          <h3 className="text-base font-semibold" style={{ color: "#EBE0DA" }}>Operations summary</h3>
          <p className="mt-1 text-xs" style={{ color: "#998F82" }}>Quick read for national NOC coordination.</p>
        </div>
        <div className="space-y-4 text-sm leading-7" style={{ color: "#D1C5B6" }}>
          <p>
            The currently highest-priority entity is{" "}
            <strong style={{ color: C_PRIMARY }}>{mostRiskyEntity?.entity.entityId ?? "N/A"}</strong>, with a risk
            score of {mostRiskyEntity?.riskScore ?? 0}.
          </p>
          <p>
            The network has <strong>{formatNumber(activeFaults)}</strong> active fault(s) and{" "}
            <strong>{formatNumber(liveNetworkStats.degradedEntities)}</strong> entity(s) under critical health score.
          </p>
          <p>
            Priority actions for the NOC are to open the most degraded entities, verify related KPIs, then correlate
            events in the national network feed.
          </p>
          <div
            className="rounded-2xl border p-4 text-xs italic"
            style={{ borderColor: C_BORDER, color: "#998F82" }}
          >
            {truncateText(
              "This summary combines existing dashboard data with Redis live state and InfluxDB events to provide an overall operator view.",
              180,
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
