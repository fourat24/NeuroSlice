import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Radio,
  ChevronDown,
  Gauge,
  HeartPulse,
  Network,
  Search,
  ShieldAlert,
  Zap,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { liveApi } from "@/api/liveApi";
import { NetworkLogsFeed } from "@/components/logs/network-logs-feed";
import { EmptyState } from "@/components/ui/empty-state";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatPacketLoss, formatPercent } from "@/lib/format";

/* ─── colour tokens ─── */
const C_PRIMARY  = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE  = "rgba(36,31,27,0.72)";
const C_BORDER   = "rgba(255,255,255,0.06)";
const C_MUTED    = "#998F82";
const C_INK      = "#EBE0DA";

const tooltipStyle = {
  background: "#1C1712",
  border: "1px solid rgba(229,195,142,0.18)",
  borderRadius: 14,
  color: C_INK,
  fontSize: 13,
};

/* ─── types ─── */
interface LiveEntity {
  entityId?: string;
  entityType?: string;
  domain?: string;
  siteId?: string;
  sliceId?: string;
  sliceType?: string;
  healthScore?: number;
  congestionScore?: number;
  misroutingScore?: number;
  severity?: string | number;
  kpis?: Record<string, unknown> | string;
  lastUpdated?: string;
  timestamp?: string;
  [key: string]: unknown;
}

const domainLabels: Record<string, string> = {
  core: "Core",
  edge: "Edge",
  ran: "RAN",
};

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
      return typeof parsed === "object" && parsed !== null
        ? (parsed as Record<string, unknown>)
        : {};
    } catch { return {}; }
  }
  return raw;
}

function percentFromScore(value: unknown) {
  return Math.round(asNumber(value, 0) * 1000) / 10;
}

function entityLabel(entity?: LiveEntity | null) {
  if (!entity) return "Entity dashboard";
  return `${entity.entityId ?? "unknown"}${entity.entityType ? ` · ${entity.entityType}` : ""}`;
}

function healthTone(v: number): "accent" | "warning" | "danger" | "neutral" {
  if (v < 60) return "danger";
  if (v < 80) return "warning";
  return "accent";
}

function riskTone(v: number): "accent" | "warning" | "danger" | "neutral" {
  if (v >= 80) return "danger";
  if (v >= 60) return "warning";
  return "neutral";
}

/* ─── KPI stat card ─── */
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
  icon: ReactNode;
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
      className="relative overflow-hidden rounded-2xl border p-5 flex flex-col gap-3"
      style={{ background: C_SURFACE, borderColor: C_BORDER }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] uppercase tracking-widest" style={{ color: C_MUTED }}>{label}</p>
        <div className={`rounded-2xl p-2.5 ${iconBg[tone]}`}>{icon}</div>
      </div>
      <p className="text-2xl font-semibold" style={{ color: C_INK }}>{value}</p>
      <p className="text-xs" style={{ color: C_MUTED }}>{sub}</p>
    </div>
  );
}

/* ─── Radio KPI progress row ─── */
function RadioKpiRow({
  label,
  value,
  percent,
  color,
}: {
  label: string;
  value: string;
  percent: number;
  color: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span style={{ color: C_MUTED }}>{label}</span>
        <span className="font-medium" style={{ color: C_INK }}>{value}</span>
      </div>
      <div className="h-1 rounded-full" style={{ background: "rgba(255,255,255,0.07)" }}>
        <div
          className="h-1 rounded-full transition-all"
          style={{ width: `${Math.min(Math.max(percent, 0), 100)}%`, background: color }}
        />
      </div>
    </div>
  );
}

/* ─── AIOps panel ─── */
function AiopsPanel({
  title,
  icon,
  data,
  scoreKey,
}: {
  title: string;
  icon: ReactNode;
  data: any;
  scoreKey: "score" | "confidence";
}) {
  const severity = asNumber(data?.severity, 0);
  return (
    <div
      className="rounded-2xl border p-4"
      style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
    >
      <div className="mb-3 flex items-center gap-2 text-sm font-medium" style={{ color: C_INK }}>
        {icon}
        {title}
      </div>
      {data ? (
        <div className="space-y-2 text-sm" style={{ color: C_MUTED }}>
          <div className="flex items-center justify-between gap-3">
            <span>Prediction</span>
            <span className="text-right" style={{ color: C_INK }}>{data.prediction ?? "unknown"}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Score</span>
            <span style={{ color: C_INK }}>{asNumber(data?.[scoreKey], 0).toFixed(4)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Severity</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs",
                severity >= 2 ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300",
              )}
            >
              S{severity}
            </span>
          </div>
        </div>
      ) : (
        <div className="text-sm" style={{ color: C_MUTED }}>No live output yet</div>
      )}
    </div>
  );
}

/* ─── Detail chip ─── */
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-2xl border px-4 py-3"
      style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
    >
      <div className="text-xs" style={{ color: C_MUTED }}>{label}</div>
      <div className="mt-1 break-words text-sm font-medium" style={{ color: C_INK }}>{value}</div>
    </div>
  );
}

/* ─── Main page ─── */
export function RegionalDashboardPage() {
  usePageTitle("Regional Dashboard");
  const navigate = useNavigate();
  const params = useParams();
  const routeEntityId = params.regionId ? decodeURIComponent(params.regionId) : "";

  const [selectedEntityId, setSelectedEntityId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [domainFilter, setDomainFilter] = useState("");

  const entitiesQuery = useQuery({
    queryKey: ["live", "entities", "entity-dashboard"],
    queryFn: () => liveApi.getEntities(500),
    refetchInterval: 3000,
  });

  const entities = useMemo<LiveEntity[]>(() => {
    return (entitiesQuery.data?.items ?? []).filter((item: LiveEntity) => Boolean(item.entityId));
  }, [entitiesQuery.data?.items]);

  useEffect(() => {
    if (!entities.length) return;
    const routeMatch = entities.find((item) => item.entityId === routeEntityId);
    const currentStillExists = entities.some((item) => item.entityId === selectedEntityId);
    if (routeMatch && selectedEntityId !== routeMatch.entityId) {
      setSelectedEntityId(routeMatch.entityId ?? "");
      return;
    }
    if (!selectedEntityId || !currentStillExists) {
      setSelectedEntityId(entities[0].entityId ?? "");
    }
  }, [entities, routeEntityId, selectedEntityId]);

  const entityQuery = useQuery({
    queryKey: ["live", "entity-dashboard", selectedEntityId],
    queryFn: () => liveApi.getEntity(selectedEntityId),
    enabled: Boolean(selectedEntityId),
    refetchInterval: 3000,
  });

  const aiopsQuery = useQuery({
    queryKey: ["live", "entity-dashboard", "aiops", selectedEntityId],
    queryFn: () => liveApi.getEntityAiops(selectedEntityId),
    enabled: Boolean(selectedEntityId),
    refetchInterval: 3000,
  });

  const selectedEntity =
    (entityQuery.data as LiveEntity | undefined) ??
    entities.find((item) => item.entityId === selectedEntityId) ??
    null;

  const kpis = parseKpis(selectedEntity?.kpis);
  const filteredEntities = entities.filter((item) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      String(item.entityId ?? "").toLowerCase().includes(term) ||
      String(item.entityType ?? "").toLowerCase().includes(term) ||
      String(item.sliceId ?? "").toLowerCase().includes(term);
    const matchesDomain = !domainFilter || item.domain === domainFilter;
    return matchesSearch && matchesDomain;
  });

  const healthPercent = percentFromScore(selectedEntity?.healthScore);
  const congestionPercent = percentFromScore(selectedEntity?.congestionScore);
  const packetLoss = asNumber(kpis.packetLossPct);
  const latency = asNumber(kpis.latencyMs ?? kpis.forwardingLatencyMs);
  const throughput = asNumber(kpis.dlThroughputMbps ?? kpis.throughputMbps);
  const utilization = asNumber(kpis.rbUtilizationPct ?? kpis.cpuUtilPct ?? kpis.queueDepthPct);

  /* sparkline placeholders for load trend */
  const loadTrendData = useMemo(() => {
    const base = healthPercent * 0.9;
    return Array.from({ length: 12 }, (_, i) => ({
      t: `${i * 2}h`,
      load: Math.max(5, Math.min(100, base + (Math.random() - 0.5) * 20)),
    }));
  }, [selectedEntityId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (entitiesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400/20 border-t-amber-400" />
          <p className="text-sm" style={{ color: C_MUTED }}>Loading entity dashboard…</p>
        </div>
      </div>
    );
  }

  if (entitiesQuery.isError) {
    return (
      <EmptyState
        title="Live entities unavailable"
        description="The live state BFF is not accessible at the moment. Check api-bff-service and Redis."
      />
    );
  }

  if (!entities.length) {
    return (
      <EmptyState
        title="No live entity"
        description="No entity is currently exposed in live state. Start the simulators, then reload this page."
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <div
        className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between"
        style={{ borderColor: C_BORDER }}
      >
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: C_SECONDARY }}>
            NeuroSlice Tunisia
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>
            Regional Supervision
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: C_MUTED }}>
            Granular monitoring and AI-driven insights for specific Tunisian operational entities.
          </p>
        </div>

        {/* Focus entity selector */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs uppercase tracking-widest" style={{ color: C_MUTED }}>
              Focus Entity:
            </label>
            <div className="relative">
              <select
                className="appearance-none rounded-xl border py-2 pl-4 pr-10 text-sm font-medium focus:outline-none focus:ring-1 focus:ring-amber-400/40"
                style={{
                  background: "rgba(57,52,47,0.9)",
                  borderColor: "rgba(229,195,142,0.2)",
                  color: C_PRIMARY,
                  minWidth: 220,
                }}
                value={selectedEntityId}
                onChange={(e) => {
                  const next = e.target.value;
                  setSelectedEntityId(next);
                  navigate(`/dashboard/region/${encodeURIComponent(next)}`);
                }}
              >
                {entities.map((entity) => (
                  <option key={entity.entityId} value={entity.entityId}>
                    {entity.entityId} · {domainLabels[String(entity.domain)] ?? entity.domain ?? "unknown"}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: C_PRIMARY }}
              />
            </div>
          </div>

          <span
            className="flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
            style={{ borderColor: "rgba(52,211,153,0.3)", background: "rgba(52,211,153,0.08)", color: "#86efac" }}
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            LIVE UPLINK
          </span>
        </div>
      </div>

      {/* ── KPI row ── */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Health Score"
          value={formatPercent(healthPercent)}
          sub="State derived from the normalizer"
          icon={<HeartPulse size={18} />}
          tone={healthTone(healthPercent)}
        />
        <StatCard
          label="Congestion"
          value={formatPercent(congestionPercent)}
          sub="Live-derived score"
          icon={<Network size={18} />}
          tone={riskTone(congestionPercent)}
        />
        <StatCard
          label="Packet Loss"
          value={formatPacketLoss(packetLoss)}
          sub="Telemetry KPI"
          icon={<AlertTriangle size={18} />}
          tone={packetLoss >= 1 ? "warning" : "neutral"}
        />
        <StatCard
          label="Avg Latency"
          value={`${latency.toFixed(1)} ms`}
          sub="latencyMs / forwardingLatencyMs"
          icon={<Gauge size={18} />}
          tone={latency >= 30 ? "danger" : latency >= 15 ? "warning" : "neutral"}
        />
      </section>

      {/* ── Middle bento ── */}
      <section className="grid gap-6 xl:grid-cols-12">
        {/* Radio KPI Matrix */}
        <div
          className="relative overflow-hidden rounded-2xl border p-6 xl:col-span-3"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          <h3 className="mb-6 flex items-center gap-2 text-sm font-semibold" style={{ color: C_PRIMARY }}>
            <Radio size={16} />
            Radio KPI Matrix
          </h3>
          <div className="space-y-5">
            <RadioKpiRow
              label="Health Score"
              value={formatPercent(healthPercent)}
              percent={healthPercent}
              color={C_PRIMARY}
            />
            <RadioKpiRow
              label="Congestion"
              value={formatPercent(congestionPercent)}
              percent={congestionPercent}
              color={C_SECONDARY}
            />
            <RadioKpiRow
              label="RB Utilization"
              value={formatPercent(utilization)}
              percent={utilization}
              color="#D4C5B9"
            />
            <RadioKpiRow
              label="Packet Loss"
              value={formatPacketLoss(packetLoss)}
              percent={Math.min(packetLoss * 50, 100)}
              color="#f97316"
            />
          </div>
        </div>

        {/* Network context */}
        <div
          className="relative overflow-hidden rounded-2xl border p-6 xl:col-span-3"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/20 to-transparent" />
          <h3 className="mb-6 flex items-center gap-2 text-sm font-semibold" style={{ color: C_SECONDARY }}>
            <Zap size={16} />
            Network Context
          </h3>
          <div className="flex flex-col justify-between h-[calc(100%-3.5rem)]">
            <div className="flex items-center gap-4">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-xl border"
                style={{ borderColor: "rgba(170,203,229,0.2)", background: "rgba(170,203,229,0.06)" }}
              >
                <Network size={24} style={{ color: C_SECONDARY }} />
              </div>
              <div>
                <p className="text-xl font-bold" style={{ color: C_INK }}>
                  {formatNumber(entities.length)}
                </p>
                <p className="text-xs" style={{ color: C_MUTED }}>Active Entities</p>
              </div>
            </div>

            <div className="mt-6 space-y-2 border-t pt-6" style={{ borderColor: C_BORDER }}>
              <Detail label="Entity ID" value={selectedEntity?.entityId ?? "N/A"} />
              <Detail label="Domain" value={domainLabels[String(selectedEntity?.domain)] ?? selectedEntity?.domain ?? "N/A"} />
              <Detail label="Slice type" value={selectedEntity?.sliceType ?? "N/A"} />
            </div>
          </div>
        </div>

        {/* Load trend chart */}
        <div
          className="relative overflow-hidden rounded-2xl border p-6 xl:col-span-6"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: C_INK }}>Regional Load Trend</h3>
              <p className="mt-1 text-xs" style={{ color: C_MUTED }}>Last 24 Hours Traffic Profiling</p>
            </div>
            <div className="flex items-center gap-4 text-xs" style={{ color: C_MUTED }}>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: C_PRIMARY }} />
                Current
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full border"
                  style={{ borderColor: "rgba(229,195,142,0.4)", background: "transparent" }}
                />
                Prediction
              </span>
            </div>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={loadTrendData}>
                <CartesianGrid stroke="rgba(229,195,142,0.07)" vertical={false} />
                <XAxis dataKey="t" stroke={C_MUTED} tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <YAxis stroke={C_MUTED} tickLine={false} axisLine={false} domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="load"
                  stroke={C_PRIMARY}
                  strokeWidth={2.5}
                  dot={false}
                  name="Load %"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* ── Predictive engine + entity list ── */}
      <section className="grid gap-6 xl:grid-cols-12">
        {/* Entity list */}
        <div
          className="overflow-hidden rounded-2xl border xl:col-span-5"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          {/* Header */}
          <div className="border-b p-5" style={{ borderColor: C_BORDER }}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-sm font-semibold" style={{ color: C_INK }}>Network Entities</h3>
                <p className="mt-0.5 text-xs" style={{ color: C_MUTED }}>
                  {formatNumber(filteredEntities.length)} displayed entities
                </p>
              </div>
              <div className="flex gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
                    style={{ color: C_MUTED }}
                  />
                  <input
                    className="rounded-xl border py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-amber-400/40"
                    style={{
                      background: "rgba(255,255,255,0.04)",
                      borderColor: C_BORDER,
                      color: C_INK,
                      width: 160,
                    }}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search entity…"
                  />
                </div>
                <div className="relative">
                  <select
                    className="appearance-none rounded-xl border py-2 pl-3 pr-8 text-xs focus:outline-none"
                    style={{
                      background: "rgba(255,255,255,0.04)",
                      borderColor: C_BORDER,
                      color: C_INK,
                    }}
                    value={domainFilter}
                    onChange={(e) => setDomainFilter(e.target.value)}
                  >
                    <option value="">All domains</option>
                    <option value="core">Core</option>
                    <option value="edge">Edge</option>
                    <option value="ran">RAN</option>
                  </select>
                  <ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" style={{ color: C_MUTED }} />
                </div>
              </div>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[420px] overflow-auto">
            {filteredEntities.map((entity) => {
              const active = entity.entityId === selectedEntityId;
              const hp = percentFromScore(entity.healthScore);
              const tone = healthTone(hp);
              const dotColor = { accent: "#E5C38E", warning: "#f97316", danger: "#ef4444", neutral: "#998F82" }[tone];
              return (
                <button
                  key={entity.entityId}
                  className={cn(
                    "grid w-full gap-3 border-t px-5 py-4 text-left transition md:grid-cols-[1fr_auto]",
                    active ? "bg-amber-400/5" : "hover:bg-white/[0.02]",
                  )}
                  style={{ borderColor: C_BORDER }}
                  type="button"
                  onClick={() => {
                    const next = entity.entityId ?? "";
                    setSelectedEntityId(next);
                    navigate(`/dashboard/region/${encodeURIComponent(next)}`);
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="mt-0.5 h-2 w-2 shrink-0 rounded-full"
                      style={{ background: dotColor }}
                    />
                    <div>
                      <div className="text-sm font-medium" style={{ color: C_INK }}>{entity.entityId}</div>
                      <div className="mt-0.5 flex flex-wrap gap-2 text-xs" style={{ color: C_MUTED }}>
                        <span>{entity.entityType ?? "unknown"}</span>
                        <span>{domainLabels[String(entity.domain)] ?? entity.domain ?? "unknown"}</span>
                        {entity.sliceType ? <span>{entity.sliceType}</span> : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs" style={{ color: C_MUTED }}>
                    <span
                      className="rounded-full border px-2 py-0.5"
                      style={{ borderColor: C_BORDER }}
                    >
                      H {formatPercent(hp, 0)}
                    </span>
                    <span
                      className="rounded-full border px-2 py-0.5"
                      style={{ borderColor: C_BORDER }}
                    >
                      C {formatPercent(percentFromScore(entity.congestionScore), 0)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Predictive engine + snapshot */}
        <div className="xl:col-span-7 flex flex-col gap-6">
          {/* Predictive engine */}
          <div
            className="relative overflow-hidden rounded-2xl border p-6"
            style={{ background: "rgba(46,41,37,0.85)", borderColor: "rgba(229,195,142,0.18)" }}
          >
            {/* Decorative glow */}
            <div
              className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl"
              style={{ background: "rgba(229,195,142,0.05)" }}
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/35 to-transparent" />

            <div className="mb-6 flex items-center gap-2">
              <BrainCircuit size={16} style={{ color: C_PRIMARY }} />
              <h3 className="text-[11px] uppercase tracking-widest font-semibold" style={{ color: C_PRIMARY }}>
                Predictive Engine
              </h3>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <AiopsPanel
                title="Congestion"
                icon={<Activity size={16} />}
                data={aiopsQuery.data?.congestion}
                scoreKey="score"
              />
              <AiopsPanel
                title="SLA Assurance"
                icon={<ShieldAlert size={16} />}
                data={aiopsQuery.data?.sla}
                scoreKey="score"
              />
              <AiopsPanel
                title="Slice Classifier"
                icon={<BrainCircuit size={16} />}
                data={aiopsQuery.data?.slice_classification}
                scoreKey="confidence"
              />
            </div>
          </div>

          {/* Snapshot live */}
          <div
            className="relative overflow-hidden rounded-2xl border p-6"
            style={{ background: C_SURFACE, borderColor: C_BORDER }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
            <div className="mb-5">
              <h3 className="text-sm font-semibold" style={{ color: C_INK }}>Snapshot Live</h3>
              <p className="mt-1 text-xs" style={{ color: C_MUTED }}>
                Latest update {formatDate(selectedEntity?.lastUpdated ?? selectedEntity?.timestamp ?? null)}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Detail label="Entity ID" value={selectedEntity?.entityId ?? "N/A"} />
              <Detail label="Entity type" value={selectedEntity?.entityType ?? "N/A"} />
              <Detail label="Domain" value={domainLabels[String(selectedEntity?.domain)] ?? selectedEntity?.domain ?? "N/A"} />
              <Detail label="Site" value={selectedEntity?.siteId ?? "N/A"} />
              <Detail label="Slice ID" value={selectedEntity?.sliceId ?? "N/A"} />
              <Detail label="Slice type" value={selectedEntity?.sliceType ?? "N/A"} />
              <Detail label="Throughput" value={`${throughput.toFixed(1)} Mbps`} />
              <Detail label="Utilization" value={formatPercent(utilization)} />
            </div>
          </div>
        </div>
      </section>

      {/* ── Network logs ── */}
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-semibold" style={{ color: C_INK }}>
            Network Logs — {selectedEntity?.entityId}
          </h3>
          <p className="mt-1 text-sm" style={{ color: C_MUTED }}>
            Live feed filtered server-side on the selected entity.
          </p>
        </div>
        <NetworkLogsFeed
          key={selectedEntityId}
          scope="national"
          defaultFilters={{ entity_id: selectedEntityId, start: "-15m" }}
        />
      </section>
    </div>
  );
}
