import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CircleAlert, CircleCheck, CircleHelp, RefreshCcw } from "lucide-react";

import { getMlopsTools, getMlopsToolsHealth } from "@/api/mlopsApi";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";
import type { MlopsServiceHealth } from "@/types/mlops";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY   = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE   = "rgba(36,31,27,0.72)";
const C_BORDER    = "rgba(255,255,255,0.06)";
const C_MUTED     = "#998F82";
const C_INK       = "#EBE0DA";

function statusBadgeStyle(status: MlopsServiceHealth): { bg: string; color: string; border: string } {
  switch (status) {
    case "UP":
      return { bg: "rgba(52,211,153,0.08)", color: "#86efac", border: "rgba(52,211,153,0.25)" };
    case "DOWN":
      return { bg: "rgba(248,113,113,0.08)", color: "#fca5a5", border: "rgba(248,113,113,0.25)" };
    default:
      return { bg: "rgba(255,255,255,0.05)", color: C_MUTED, border: C_BORDER };
  }
}

function ServiceIcon({ status }: { status: MlopsServiceHealth }) {
  if (status === "UP") return <CircleCheck size={16} className="text-emerald-400" />;
  if (status === "DOWN") return <CircleAlert size={16} className="text-red-400" />;
  return <CircleHelp size={16} style={{ color: C_MUTED }} />;
}

export function MonitoringToolsPage() {
  usePageTitle("Monitoring Tools");

  const toolsQuery = useQuery({
    queryKey: ["mlops", "tools"],
    queryFn: getMlopsTools,
    staleTime: 60_000,
  });
  const healthQuery = useQuery({
    queryKey: ["mlops", "tools", "health"],
    queryFn: getMlopsToolsHealth,
    refetchInterval: 30_000,
  });

  function refreshAll() {
    void toolsQuery.refetch();
    void healthQuery.refetch();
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
            Monitoring Tools
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>
            Observability Tooling
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: C_MUTED }}>
            Direct access to Grafana, Kibana, Prometheus, MLflow, MinIO, and other operational consoles exposed through
            the Kong gateway.
          </p>
        </div>
        <Button variant="secondary" onClick={refreshAll}>
          <RefreshCcw size={16} />
          Refresh
        </Button>
      </div>

      {/* ── Tool links ── */}
      <section
        className="relative overflow-hidden rounded-2xl border p-6"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
        <div className="mb-5">
          <h3 className="text-base font-semibold" style={{ color: C_INK }}>Tool links</h3>
          <p className="mt-1 text-sm" style={{ color: C_MUTED }}>
            Open the external monitoring and platform consoles without mixing them with XAI model explanations.
          </p>
        </div>

        {toolsQuery.isLoading && (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[...Array(6)].map((_, index) => (
              <div
                key={index}
                className="h-28 animate-pulse rounded-2xl border"
                style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
              />
            ))}
          </div>
        )}

        {toolsQuery.isError && (
          <div
            className="rounded-2xl border p-4 text-sm"
            style={{ borderColor: "rgba(248,113,113,0.2)", background: "rgba(248,113,113,0.08)", color: "#fca5a5" }}
          >
            Tool links unavailable. The dashboard backend could not load monitoring tool URLs.
          </div>
        )}

        {toolsQuery.isSuccess && (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {toolsQuery.data.tools.map((tool) => (
              <a
                key={tool.key}
                href={tool.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-32 items-start justify-between gap-3 rounded-2xl border p-4 transition"
                style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(229,195,142,0.3)";
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = C_BORDER;
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.02)";
                }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold" style={{ color: C_INK }}>{tool.name}</div>
                  <div className="mt-1 text-xs leading-5" style={{ color: C_MUTED }}>{tool.description}</div>
                  <div className="mt-3 break-all font-mono text-xs" style={{ color: "#AACBE5" }}>{tool.url}</div>
                </div>
                <ArrowUpRight size={18} className="shrink-0 transition" style={{ color: C_MUTED }} />
              </a>
            ))}
          </div>
        )}
      </section>

      {/* ── Service health ── */}
      <section
        className="relative overflow-hidden rounded-2xl border p-6"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
        <div className="mb-5">
          <h3 className="text-base font-semibold" style={{ color: C_INK }}>Service health</h3>
          <p className="mt-1 text-sm" style={{ color: C_MUTED }}>
            Live checks for tool endpoints, refreshed automatically every 30 seconds.
          </p>
        </div>

        {healthQuery.isLoading && (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[...Array(6)].map((_, index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-2xl border"
                style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
              />
            ))}
          </div>
        )}

        {healthQuery.isError && (
          <div
            className="rounded-2xl border p-4 text-sm"
            style={{ borderColor: "rgba(248,113,113,0.2)", background: "rgba(248,113,113,0.08)", color: "#fca5a5" }}
          >
            Service health unavailable. The dashboard backend could not check the monitoring services.
          </div>
        )}

        {healthQuery.isSuccess && (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {healthQuery.data.services.map((service) => {
              const badge = statusBadgeStyle(service.status);
              return (
                <div
                  key={service.name}
                  className="flex items-start justify-between gap-3 rounded-2xl border p-4"
                  style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: C_INK }}>
                      <ServiceIcon status={service.status} />
                      {service.name}
                    </div>
                    <div className="mt-2 break-all font-mono text-xs" style={{ color: C_MUTED }}>
                      {service.url}
                    </div>
                    {service.detail && (
                      <div className="mt-2 text-xs leading-5" style={{ color: C_MUTED }}>{service.detail}</div>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className="rounded-full border px-2 py-0.5 text-xs font-medium"
                      style={{ background: badge.bg, color: badge.color, borderColor: badge.border }}
                    >
                      {service.status}
                    </span>
                    {service.latency_ms !== null && (
                      <div className="mt-1 text-xs" style={{ color: C_MUTED }}>{service.latency_ms} ms</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
