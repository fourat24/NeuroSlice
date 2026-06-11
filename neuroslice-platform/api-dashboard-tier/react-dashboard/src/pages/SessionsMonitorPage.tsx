import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Filter, Radar, ShieldAlert, Waves } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { getNationalDashboard } from "@/api/dashboardApi";
import { getSessions } from "@/api/sessionApi";
import { SearchInput } from "@/components/filters/search-input";
import { SessionDetailDrawer } from "@/components/layout/session-detail-drawer";
import { SessionsTable } from "@/components/tables/sessions-table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatNumber } from "@/lib/format";
import type { RiskLevel, SliceType } from "@/types/shared";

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

export function SessionsMonitorPage() {
  usePageTitle("Sessions Monitor");

  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [region, setRegion] = useState(searchParams.get("region") ?? "");
  const [risk, setRisk] = useState<"" | RiskLevel>("");
  const [slice, setSlice] = useState<"" | SliceType>("");
  const [inspectedSessionId, setInspectedSessionId] = useState<number | null>(null);

  const regionsQuery = useQuery({
    queryKey: ["dashboard", "national", "region-list"],
    queryFn: getNationalDashboard,
  });

  const sessionsQuery = useQuery({
    queryKey: ["sessions", { page, region, risk, slice }],
    queryFn: () =>
      getSessions({
        page,
        pageSize: 20,
        region: region || undefined,
        risk: risk || undefined,
        slice: slice || undefined,
      }),
  });

  useEffect(() => {
    setPage(1);
  }, [region, risk, slice]);

  const filteredSessions = useMemo(() => {
    const items = sessionsQuery.data?.items ?? [];
    const normalized = search.trim().toLowerCase();
    if (!normalized) return items;
    return items.filter((item) => {
      return (
        item.session_code.toLowerCase().includes(normalized) ||
        item.region.name.toLowerCase().includes(normalized) ||
        item.region.code.toLowerCase().includes(normalized)
      );
    });
  }, [sessionsQuery.data?.items, search]);

  const stats = useMemo(() => {
    const items = filteredSessions;
    const highRisk = items.filter((item) => {
      return item.prediction?.risk_level === "HIGH" || item.prediction?.risk_level === "CRITICAL";
    }).length;
    const avgLatency = items.reduce((sum, item) => sum + item.latency_ms, 0) / (items.length || 1);
    const coveredRegions = new Set(items.map((item) => item.region.code)).size;
    return { itemsCount: items.length, highRisk, avgLatency, coveredRegions };
  }, [filteredSessions]);

  if (sessionsQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400/20 border-t-amber-400" />
          <p className="text-sm" style={{ color: C_MUTED }}>Loading sessions…</p>
        </div>
      </div>
    );
  }

  if (sessionsQuery.isError) {
    return (
      <EmptyState
        title="Sessions unavailable"
        description="Unable to retrieve the sessions list from session-service."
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
            Operational sessions
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>
            Sessions Monitor
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: C_MUTED }}>
            Operational monitoring of network sessions, with filters by region, slice, and risk level, plus on-demand
            operator details.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            placeholder="Search for a session or region..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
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
          <Select value={slice} onChange={(event) => setSlice(event.target.value as "" | SliceType)}>
            <option value="">All slices</option>
            <option value="eMBB">eMBB</option>
            <option value="URLLC">URLLC</option>
            <option value="mMTC">mMTC</option>
            <option value="ERLLC">ERLLC</option>
            <option value="feMBB">feMBB</option>
            <option value="umMTC">umMTC</option>
            <option value="MBRLLC">MBRLLC</option>
            <option value="mURLLC">mURLLC</option>
          </Select>
        </div>
      </div>

      {/* ── KPI row ── */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Displayed sessions"
          value={formatNumber(stats.itemsCount)}
          sub="Current result after filters"
          icon={<Radar size={20} />}
          tone="accent"
        />
        <StatCard
          label="High risk"
          value={formatNumber(stats.highRisk)}
          sub="Sessions to escalate quickly"
          icon={<ShieldAlert size={20} />}
          tone={stats.highRisk > 0 ? "danger" : "neutral"}
        />
        <StatCard
          label="Average latency"
          value={`${stats.avgLatency.toFixed(1)} ms`}
          sub="On the current page"
          icon={<Waves size={20} />}
          tone="neutral"
        />
        <StatCard
          label="Covered regions"
          value={formatNumber(stats.coveredRegions)}
          sub="Presence in the filtered snapshot"
          icon={<Filter size={20} />}
          tone="accent"
        />
      </section>

      {filteredSessions.length ? (
        <>
          <SessionsTable
            sessions={filteredSessions}
            onInspect={(sessionId) => setInspectedSessionId(sessionId)}
          />

          {/* Pagination */}
          <div
            className="relative overflow-hidden rounded-2xl border flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between"
            style={{ background: C_SURFACE, borderColor: C_BORDER }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
            <div className="text-sm" style={{ color: C_MUTED }}>
              Page {sessionsQuery.data?.pagination.page} / {sessionsQuery.data?.pagination.total_pages} ·{" "}
              {formatNumber(sessionsQuery.data?.pagination.total ?? 0)} total sessions
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={page >= (sessionsQuery.data?.pagination.total_pages ?? 1)}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          title="No session"
          description="No session matches the selected filters or the current local search."
        />
      )}

      <SessionDetailDrawer
        sessionId={inspectedSessionId}
        open={inspectedSessionId !== null}
        onClose={() => setInspectedSessionId(null)}
      />
    </div>
  );
}
