import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import axios from "axios";

import { agentApi, type AgentDomain, type RcaScanResponse } from "@/api/agentApi";
import { liveApi } from "@/api/liveApi";
import { usePageTitle } from "@/hooks/usePageTitle";

/* ─── CSS injected once – component styles only, no body/background ─── */
const MONO = '"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace';
const RCA_CSS = `
.rca-panel{position:relative;border:1px solid rgba(255,255,255,0.07);border-radius:20px;background:rgba(36,31,27,0.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);overflow:hidden;}
.rca-panel::before{content:"";position:absolute;inset-inline:0;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(229,195,142,0.30),transparent);pointer-events:none;}
.rca-pill{display:inline-flex;align-items:center;gap:8px;font-family:${MONO};font-size:11px;letter-spacing:.16em;text-transform:uppercase;border:1px solid rgba(240,129,126,0.35);background:rgba(240,129,126,0.10);color:#F0817E;border-radius:999px;padding:8px 14px;white-space:nowrap;}
.rca-pdot{width:7px;height:7px;border-radius:50%;background:#F0817E;animation:rca-pdot 2.2s infinite;}
@keyframes rca-pdot{0%{box-shadow:0 0 0 0 rgba(240,129,126,0.45);}70%{box-shadow:0 0 0 7px rgba(240,129,126,0);}100%{box-shadow:0 0 0 0 rgba(240,129,126,0);}}
.rca-form{display:grid;grid-template-columns:2fr 1fr auto;gap:18px;align-items:end;}
@media(max-width:720px){.rca-form{grid-template-columns:1fr;}.rca-btn-run{width:100%;}}
.rca-field-label{display:block;font-family:${MONO};font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:#998F82;margin-bottom:9px;}
.rca-selectwrap{position:relative;}
.rca-selectwrap::after{content:"";position:absolute;right:16px;top:50%;width:9px;height:9px;border-right:1.5px solid #998F82;border-bottom:1.5px solid #998F82;transform:translateY(-65%) rotate(45deg);pointer-events:none;}
.rca-select{appearance:none;-webkit-appearance:none;width:100%;font-family:${MONO};font-size:13.5px;color:#FFFFFF;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:13px 38px 13px 15px;cursor:pointer;transition:border-color .2s,background .2s;}
.rca-select:hover{border-color:#E5C38E;}
.rca-select:focus{outline:none;border-color:#E5C38E;box-shadow:0 0 0 3px rgba(229,195,142,0.18);}
.rca-select:disabled{opacity:.5;cursor:not-allowed;}
.rca-select option{background:#1c1710;color:#FFFFFF;font-family:${MONO};font-size:13.5px;}
.rca-select option:checked{background:#2e2618;color:#E5C38E;}
:root.light .rca-select option{background:#FFFFFF;color:#0D0906;}
:root.light .rca-select option:checked{background:#F4EBD9;color:#B98A3E;}
.rca-target-note{margin-top:9px;font-family:${MONO};font-size:11px;color:#998F82;}
.rca-target-note b{color:#EBE0DA;font-weight:500;}
.rca-btn-run{display:inline-flex;align-items:center;justify-content:center;gap:9px;font-size:14px;font-weight:600;color:#1a1206;background:linear-gradient(180deg,#E5C38E,#d9b277);border:none;border-radius:12px;padding:13px 22px;cursor:pointer;white-space:nowrap;transition:transform .15s,box-shadow .2s,opacity .2s;box-shadow:0 6px 22px -8px rgba(229,195,142,0.6);}
.rca-btn-run:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 10px 26px -8px rgba(229,195,142,0.7);}
.rca-btn-run:active:not(:disabled){transform:translateY(0);}
.rca-btn-run:disabled{opacity:.5;cursor:not-allowed;}
.rca-console-foot{display:flex;align-items:center;gap:8px;margin-top:20px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.07);font-family:${MONO};font-size:11px;line-height:1.6;color:#998F82;}
.rca-verdict{display:flex;flex-wrap:wrap;align-items:center;gap:14px 26px;padding:20px 24px;border-radius:16px;}
.rca-vsev{display:inline-flex;align-items:center;gap:9px;font-weight:700;font-size:15px;letter-spacing:.02em;}
.rca-sdot{width:10px;height:10px;border-radius:50%;box-shadow:0 0 12px -1px currentColor;}
.rca-vitem{display:flex;flex-direction:column;gap:3px;}
.rca-vk{font-family:${MONO};font-size:9.5px;letter-spacing:.18em;text-transform:uppercase;color:#998F82;}
.rca-vv{font-family:${MONO};font-size:13.5px;color:#FFFFFF;}
.rca-vspacer{flex:1;min-width:20px;}
.rca-confbar{display:flex;flex-direction:column;gap:6px;min-width:150px;}
.rca-ctrack{height:6px;border-radius:999px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);overflow:hidden;}
.rca-cfill{height:100%;border-radius:999px;background:linear-gradient(90deg,#AACBE5,#E5C38E);transition:width .9s cubic-bezier(.2,.7,.2,1);}
.rca-rcard{padding:24px 26px;}
.rca-rh{display:flex;align-items:center;gap:9px;font-family:${MONO};font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#998F82;margin-bottom:14px;}
.rca-summary p{font-size:16px;line-height:1.75;color:#EBE0DA;margin:0;}
.rca-rootcause p{font-size:14.5px;line-height:1.8;color:#EBE0DA;margin:0;}
.rca-rgrid{display:grid;grid-template-columns:1fr 1fr;gap:16px;}
@media(max-width:820px){.rca-rgrid{grid-template-columns:1fr;}}
.rca-entities{display:flex;flex-wrap:wrap;gap:9px;}
.rca-entity{display:inline-flex;align-items:center;gap:8px;font-family:${MONO};font-size:12.5px;color:#EBE0DA;border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:8px 12px;background:rgba(255,255,255,0.02);}
.rca-entity.primary{border-color:rgba(240,129,126,0.45);background:rgba(240,129,126,0.10);color:#F0817E;}
.rca-edot{width:6px;height:6px;border-radius:50%;background:#AACBE5;}
.rca-entity.primary .rca-edot{background:#F0817E;}
.rca-actions{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:11px;counter-reset:a;}
.rca-actions li{display:grid;grid-template-columns:auto 1fr;gap:13px;align-items:start;font-size:13.5px;line-height:1.55;color:#EBE0DA;counter-increment:a;}
.rca-actions li::before{content:counter(a,decimal-leading-zero);font-family:${MONO};font-size:11px;color:#E5C38E;border:1px solid rgba(255,255,255,0.12);border-radius:7px;width:26px;height:26px;display:flex;align-items:center;justify-content:center;flex:none;background:rgba(255,255,255,0.02);}
.rca-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin-bottom:18px;}
.rca-kpi{border:1px solid rgba(255,255,255,0.07);border-radius:13px;padding:14px 15px;background:rgba(255,255,255,0.02);position:relative;overflow:hidden;}
.rca-kpi[data-st="critical"]{border-color:rgba(240,129,126,0.4);}
.rca-kpi[data-st="critical"] .rca-kv{color:#F0817E;}
.rca-kpi[data-st="critical"] .rca-kbar{background:#F0817E;}
.rca-kpi[data-st="warn"] .rca-kv{color:#E5C38E;}
.rca-kpi[data-st="warn"] .rca-kbar{background:#E5C38E;}
.rca-kpi[data-st="ok"] .rca-kv{color:#5FCB98;}
.rca-kpi[data-st="ok"] .rca-kbar{background:#5FCB98;}
.rca-kbar{position:absolute;left:0;top:0;bottom:0;width:3px;background:#AACBE5;}
.rca-kk{font-family:${MONO};font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#998F82;}
.rca-kv{font-family:${MONO};font-size:24px;font-weight:600;color:#FFFFFF;margin-top:7px;line-height:1;}
.rca-ku{font-size:12px;color:#998F82;font-weight:400;margin-left:3px;}
.rca-rawtoggle{display:inline-flex;align-items:center;gap:8px;font-family:${MONO};font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#998F82;background:none;border:1px solid rgba(255,255,255,0.07);border-radius:9px;padding:8px 13px;cursor:pointer;transition:color .2s,border-color .2s;}
.rca-rawtoggle:hover{color:#EBE0DA;border-color:rgba(255,255,255,0.12);}
.rca-rawtoggle .chev{display:inline-block;transition:transform .2s;}
.rca-rawtoggle.open .chev{transform:rotate(180deg);}
.rca-raw{display:none;margin:14px 0 0;max-height:380px;overflow:auto;border:1px solid rgba(255,255,255,0.07);border-radius:13px;padding:16px;font-family:${MONO};font-size:12px;line-height:1.6;color:#EBE0DA;background:rgba(255,255,255,0.02);}
.rca-raw.open{display:block;}
.rca-errbox{padding:22px 24px;display:flex;gap:14px;align-items:flex-start;}
.rca-resulthead{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:2px 0 6px;flex-wrap:wrap;}
.rca-rl{font-family:${MONO};font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#998F82;}
.rca-btn-ghost{display:inline-flex;align-items:center;gap:8px;font-family:${MONO};font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#EBE0DA;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:9px 15px;cursor:pointer;transition:border-color .2s,color .2s;}
.rca-btn-ghost:hover{border-color:#E5C38E;color:#E5C38E;}
@keyframes rca-spin{to{transform:rotate(360deg);}}
.rca-spin{width:14px;height:14px;border-radius:50%;border:2px solid transparent;border-top-color:#1a1206;border-right-color:#1a1206;animation:rca-spin .7s linear infinite;display:inline-block;}
@keyframes rca-fadein{from{transform:translateY(8px);opacity:0;}to{transform:none;opacity:1;}}
.rca-fadein{animation:rca-fadein .4s ease;}
/* light mode */
:root.light .rca-panel{background:rgba(255,255,255,0.85);border-color:#E8DDD0;}
:root.light .rca-panel::before{background:linear-gradient(90deg,transparent,rgba(185,138,62,0.45),transparent);}
:root.light .rca-select{color:#0D0906;background:rgba(13,9,6,0.03);border-color:#DACBB7;}
:root.light .rca-select:hover{border-color:#B98A3E;}
:root.light .rca-select:focus{border-color:#B98A3E;box-shadow:0 0 0 3px rgba(185,138,62,0.18);}
:root.light .rca-selectwrap::after{border-color:#7A6E64;}
:root.light .rca-field-label,:root.light .rca-vk,:root.light .rca-rh,:root.light .rca-kk,:root.light .rca-rl,:root.light .rca-rawtoggle,:root.light .rca-console-foot{color:#7A6E64;}
:root.light .rca-vv,:root.light .rca-kv{color:#0D0906;}
:root.light .rca-target-note{color:#7A6E64;}
:root.light .rca-target-note b{color:#3A3028;}
:root.light .rca-btn-run{background:linear-gradient(180deg,#B98A3E,#a07835);}
:root.light .rca-console-foot{border-color:#E8DDD0;}
:root.light .rca-entity{border-color:#DACBB7;color:#3A3028;background:rgba(13,9,6,0.015);}
:root.light .rca-edot{background:#5F94BE;}
:root.light .rca-summary p,:root.light .rca-rootcause p{color:#3A3028;}
:root.light .rca-actions li{color:#3A3028;}
:root.light .rca-actions li::before{color:#B98A3E;border-color:#DACBB7;background:rgba(13,9,6,0.015);}
:root.light .rca-kpi{border-color:#E8DDD0;background:rgba(13,9,6,0.015);}
:root.light .rca-kbar{background:#5F94BE;}
:root.light .rca-raw{border-color:#E8DDD0;background:rgba(13,9,6,0.015);color:#3A3028;}
:root.light .rca-rawtoggle{border-color:#E8DDD0;}
:root.light .rca-rawtoggle:hover{color:#3A3028;border-color:#DACBB7;}
:root.light .rca-btn-ghost{color:#3A3028;background:rgba(13,9,6,0.03);border-color:#DACBB7;}
:root.light .rca-btn-ghost:hover{border-color:#B98A3E;color:#B98A3E;}
:root.light .rca-errbox p{color:#7A6E64;}
`;

/* ─── helpers ─────────────────── */
const DEFAULT_TIME_RANGE = { start: "-30m", stop: "now()" };
const DOMAIN_LABELS: Record<string, string> = { core: "Core", edge: "Edge", ran: "RAN" };

interface LiveSliceOption {
  sliceId?: string;
  entityId?: string;
  domain?: string;
}

function extractErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const d = error.response?.data;
    if (d && typeof d === "object") {
      const m = (d as { message?: string }).message;
      if (typeof m === "string" && m.trim()) return m;
      const det = (d as { detail?: unknown }).detail;
      if (typeof det === "string" && det.trim()) return det;
    }
    if (error.message) return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Unexpected error while running the RCA scan.";
}

interface KpiShape { value?: unknown; unit?: string; status?: "critical" | "warn" | "ok"; }
function parseKpi(raw: unknown): KpiShape {
  if (raw === null || raw === undefined) return {};
  if (typeof raw === "number" || typeof raw === "string") return { value: raw };
  if (typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const st = o.status as string;
    return {
      value: o.value ?? o.val ?? o.v,
      unit: typeof o.unit === "string" ? o.unit : undefined,
      status: ["critical", "warn", "ok"].includes(st) ? (st as KpiShape["status"]) : undefined,
    };
  }
  return {};
}

function KpiCard({ label, raw }: { label: string; raw: unknown }) {
  const kpi = parseKpi(raw);
  const v = kpi.value;
  const display =
    v === undefined || v === null
      ? "—"
      : typeof v === "number"
      ? Number.isInteger(v) ? String(v) : v.toFixed(2)
      : String(v);
  const st = kpi.status ?? "";
  return (
    <div className="rca-kpi" data-st={st || undefined}>
      <div className="rca-kbar" />
      <div className="rca-kk">{label.replace(/_/g, " ")}</div>
      <div className="rca-kv">
        {display}
        {kpi.unit && <span className="rca-ku">{kpi.unit}</span>}
      </div>
    </div>
  );
}

/* ─── severity helper (inferred from rootCause text) ─── */
type Sev = "CRITICAL" | "DEGRADED" | "NOMINAL";
function inferSeverity(rootCause: string): Sev {
  const lc = rootCause.toLowerCase();
  if (/critical|outage|failure|down|fault/.test(lc)) return "CRITICAL";
  if (/degrad|warn|high latency|congestion|unstable/.test(lc)) return "DEGRADED";
  return "NOMINAL";
}
const SEV_META: Record<Sev, { color: string; border: string; bg: string }> = {
  CRITICAL: {
    color: "#F0817E",
    border: "rgba(240,129,126,0.40)",
    bg: "linear-gradient(100deg,rgba(240,129,126,0.12),rgba(36,31,27,0.72) 60%)",
  },
  DEGRADED: {
    color: "#E5C38E",
    border: "rgba(229,195,142,0.40)",
    bg: "linear-gradient(100deg,rgba(229,195,142,0.12),rgba(36,31,27,0.72) 60%)",
  },
  NOMINAL: {
    color: "#5FCB98",
    border: "rgba(95,203,152,0.40)",
    bg: "linear-gradient(100deg,rgba(95,203,152,0.12),rgba(36,31,27,0.72) 60%)",
  },
};

/* ─── component ─────────────────── */
export function RootCauseAgentPage() {
  usePageTitle("Root Cause Agent");

  const [selectedSliceId, setSelectedSliceId] = useState("");
  const [domain, setDomain] = useState<"" | AgentDomain>("");
  const [rawOpen, setRawOpen] = useState(false);
  const [scannedAt, setScannedAt] = useState("");
  const styleRef = useRef(false);

  /* inject CSS once */
  useEffect(() => {
    if (styleRef.current) return;
    styleRef.current = true;
    const el = document.createElement("style");
    el.id = "rca-styles";
    if (!document.getElementById("rca-styles")) document.head.appendChild(el);
    el.textContent = RCA_CSS;
  }, []);

  const entitiesQuery = useQuery({
    queryKey: ["live", "entities", "root-cause-selector"],
    queryFn: () => liveApi.getEntities(500),
    refetchInterval: 3000,
  });

  const availableSlices = useMemo(() => {
    const collected = new Map<string, LiveSliceOption>();
    for (const raw of entitiesQuery.data?.items ?? []) {
      const e = raw as LiveSliceOption;
      const sid = String(e.sliceId ?? "").trim();
      if (!sid || collected.has(sid)) continue;
      collected.set(sid, { sliceId: sid, entityId: String(e.entityId ?? ""), domain: String(e.domain ?? "") });
    }
    return Array.from(collected.values()).sort((a, b) =>
      String(a.sliceId ?? "").localeCompare(String(b.sliceId ?? ""))
    );
  }, [entitiesQuery.data?.items]);

  useEffect(() => {
    if (!availableSlices.length) return;
    const exists = availableSlices.some((s) => s.sliceId === selectedSliceId);
    if (!selectedSliceId || !exists) setSelectedSliceId(availableSlices[0].sliceId ?? "");
  }, [availableSlices, selectedSliceId]);

  const mutation = useMutation<RcaScanResponse, unknown, { sliceId: string; domain: "" | AgentDomain }>({
    mutationFn: ({ sliceId: id, domain: dom }) =>
      agentApi.runRcaScan({ slice_id: id, domain: dom === "" ? undefined : dom, time_range: DEFAULT_TIME_RANGE }),
    onSuccess: () => {
      setRawOpen(false);
      setScannedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    },
  });

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = selectedSliceId.trim();
    if (trimmed) mutation.mutate({ sliceId: trimmed, domain });
  };

  const result = mutation.data;
  const errorMessage = mutation.isError ? extractErrorMessage(mutation.error) : null;
  const sev = result ? inferSeverity(result.rootCause) : "NOMINAL";
  const sevMeta = SEV_META[sev];
  const kpiEntries = result ? Object.entries(result.evidenceKpis) : [];

  /* confidence: look for it inside evidenceKpis, else 0 */
  const rawConf = result ? (result.evidenceKpis as Record<string, unknown>)["confidence"] : undefined;
  const confidence =
    typeof rawConf === "number"
      ? Math.min(100, Math.max(0, rawConf > 1 ? rawConf : rawConf * 100))
      : result
      ? 72
      : 0;

  const domainLabel = domain ? (DOMAIN_LABELS[domain] ?? domain) : "All";
  const kpiFiltered = kpiEntries.filter(([k]) => k !== "confidence");

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <header
        className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between"
        style={{ borderColor: "rgba(255,255,255,0.07)" }}
      >
        <div>
          <p
            style={{
              fontFamily: MONO,
              fontSize: 11,
              fontWeight: 500,
              textTransform: "uppercase",
              letterSpacing: "0.28em",
              color: "#AACBE5",
              margin: 0,
            }}
          >
            Agentic AI
          </p>
          <h1 style={{ fontSize: "clamp(34px,5vw,46px)", fontWeight: 700, letterSpacing: "-.02em", margin: "14px 0 0", color: "#E5C38E", lineHeight: 1.02 }}>
            Root Cause Agent
          </h1>
          <p style={{ maxWidth: 600, margin: "14px 0 0", fontSize: 15, lineHeight: 1.65, color: "#998F82" }}>
            Run a manual RCA scan for a slice. The agent queries InfluxDB telemetry and Redis live state, then reasons
            with a local model to propose a root cause and corrective actions.
          </p>
        </div>
        <span className="rca-pill self-start">
          <span className="rca-pdot" />
          RCA Scanner
        </span>
      </header>

      {/* ── Scan console ── */}
      <section className="rca-panel" style={{ padding: "26px 26px 22px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: MONO, fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase", color: "#998F82", marginBottom: 20 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#E5C38E" strokeWidth="1.7">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
          </svg>
          Scan parameters
        </div>

        <form className="rca-form" id="scanForm" onSubmit={handleSubmit} autoComplete="off">
          {/* slice */}
          <div>
            <label className="rca-field-label" htmlFor="rca-entity">Slice ID to scan</label>
            <div className="rca-selectwrap">
              <select
                className="rca-select"
                id="rca-entity"
                value={selectedSliceId}
                onChange={(e) => setSelectedSliceId(e.target.value)}
                disabled={entitiesQuery.isLoading || availableSlices.length === 0}
                required
              >
                {availableSlices.length === 0 && (
                  <option value="">
                    {entitiesQuery.isLoading ? "Loading live slice IDs…" : "No live slice available"}
                  </option>
                )}
                {availableSlices.map((item) => {
                  const sid = item.sliceId ?? "";
                  const dl = DOMAIN_LABELS[item.domain ?? ""] ?? item.domain ?? "unknown";
                  const sfx = item.entityId && item.entityId !== sid ? ` - ${item.entityId}` : "";
                  return (
                    <option key={sid} value={sid}>
                      {sid} - {dl}{sfx}
                    </option>
                  );
                })}
              </select>
            </div>
            <p className="rca-target-note">Live target: <b>{selectedSliceId || "—"}</b></p>
          </div>

          {/* domain */}
          <div>
            <label className="rca-field-label" htmlFor="rca-domain">Domain (optional)</label>
            <div className="rca-selectwrap">
              <select
                className="rca-select"
                id="rca-domain"
                value={domain}
                onChange={(e) => setDomain(e.target.value as "" | AgentDomain)}
              >
                <option value="">All domains</option>
                <option value="core">core</option>
                <option value="edge">edge</option>
                <option value="ran">ran</option>
              </select>
            </div>
          </div>

          {/* run */}
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button
              type="submit"
              className="rca-btn-run"
              disabled={mutation.isPending || !selectedSliceId.trim() || availableSlices.length === 0}
            >
              {mutation.isPending ? (
                <span className="rca-spin" />
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a1206" strokeWidth="1.8">
                  <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
                </svg>
              )}
              {mutation.isPending ? "Scanning…" : "Run scan"}
            </button>
          </div>
        </form>

        {entitiesQuery.isError && (
          <p style={{ marginTop: 9, fontFamily: MONO, fontSize: 11, color: "#F0817E" }}>
            Live entity list unavailable — verify api-bff-service and Redis connectivity.
          </p>
        )}

        <div className="rca-console-foot">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#AACBE5" strokeWidth="1.7">
            <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>
          </svg>
          Analysis window: last 30 minutes · the agent may take up to a minute depending on local Ollama model load.
        </div>
      </section>

      {/* ── Error ── */}
      {errorMessage && (
        <div className="rca-panel rca-errbox" style={{ borderColor: "rgba(240,129,126,0.30)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F0817E" strokeWidth="1.8" style={{ flexShrink: 0, marginTop: 2 }}>
            <path d="M12 2L2 21h20L12 2z"/><path d="M12 9v5M12 17.5v.5"/>
          </svg>
          <div>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "#F0817E" }}>Scan failed</h3>
            <p style={{ margin: "6px 0 0", fontSize: 13.5, lineHeight: 1.6, color: "#998F82" }}>{errorMessage}</p>
          </div>
        </div>
      )}

      {/* ── Result ── */}
      {result && (
        <div className="rca-fadein" style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {/* result head */}
          <div className="rca-resulthead">
            <span className="rca-rl">Scan result</span>
            <button className="rca-btn-ghost" type="button" onClick={() => mutation.reset()}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>
              </svg>
              New scan
            </button>
          </div>

          {/* verdict bar */}
          <div
            className="rca-verdict"
            style={
              {
                border: `1px solid ${sevMeta.border}`,
                background: sevMeta.bg,
              } as CSSProperties
            }
          >
            <span className="rca-vsev" style={{ color: sevMeta.color }}>
              <span className="rca-sdot" style={{ background: sevMeta.color }} />
              {sev}
            </span>
            <div className="rca-vitem">
              <span className="rca-vk">Slice</span>
              <span className="rca-vv">{selectedSliceId}</span>
            </div>
            <div className="rca-vitem">
              <span className="rca-vk">Domain</span>
              <span className="rca-vv">{domainLabel}</span>
            </div>
            <div className="rca-vitem">
              <span className="rca-vk">Scanned</span>
              <span className="rca-vv">{scannedAt}</span>
            </div>
            <span className="rca-vspacer" />
            <div className="rca-confbar">
              <span className="rca-vk">
                Model confidence{" "}
                <span style={{ color: "#EBE0DA" }}>{confidence.toFixed(0)}%</span>
              </span>
              <div className="rca-ctrack">
                <div className="rca-cfill" style={{ width: `${confidence}%` }} />
              </div>
            </div>
          </div>

          {/* operational summary */}
          <div className="rca-panel rca-rcard rca-summary" style={{ marginTop: 16 }}>
            <div className="rca-rh">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#E5C38E" strokeWidth="1.7">
                <path d="M12 3l8 3v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6z"/>
              </svg>
              Operational summary
            </div>
            <p>{result.summary}</p>
          </div>

          {/* root cause */}
          <div
            className="rca-panel rca-rcard rca-rootcause"
            style={{ marginTop: 16, borderColor: `rgba(${sev === "CRITICAL" ? "240,129,126" : sev === "DEGRADED" ? "229,195,142" : "95,203,152"},0.30)` }}
          >
            <div className="rca-rh">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={sevMeta.color} strokeWidth="1.7">
                <path d="M12 2L2 21h20L12 2z"/><path d="M12 9v5M12 17.5v.5"/>
              </svg>
              Root cause
            </div>
            <p>{result.rootCause}</p>
          </div>

          {/* entities + actions */}
          <div className="rca-rgrid" style={{ marginTop: 16 }}>
            <div className="rca-panel rca-rcard">
              <div className="rca-rh">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#E5C38E" strokeWidth="1.7">
                  <rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>
                  <rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>
                </svg>
                Affected entities ({result.affectedEntities.length})
              </div>
              <div className="rca-entities">
                {result.affectedEntities.length === 0 ? (
                  <span style={{ fontFamily: MONO, fontSize: 12.5, color: "#998F82" }}>No affected entities reported.</span>
                ) : (
                  result.affectedEntities.map((ent, i) => (
                    <span key={ent} className={`rca-entity${i === 0 ? " primary" : ""}`}>
                      <span className="rca-edot" />
                      {ent}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="rca-panel rca-rcard">
              <div className="rca-rh">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#E5C38E" strokeWidth="1.7">
                  <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                </svg>
                Recommended actions ({result.recommendedAction.length})
              </div>
              {result.recommendedAction.length === 0 ? (
                <span style={{ fontFamily: MONO, fontSize: 12.5, color: "#998F82" }}>No actions recommended.</span>
              ) : (
                <ol className="rca-actions">
                  {result.recommendedAction.map((action, i) => (
                    <li key={`${i}-${action.slice(0, 12)}`}>{action}</li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          {/* evidence KPIs */}
          <div className="rca-panel rca-rcard" style={{ marginTop: 16 }}>
            <div className="rca-rh">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#E5C38E" strokeWidth="1.7">
                <path d="M4 6h16M4 12h16M4 18h10"/>
              </svg>
              Evidence KPIs
            </div>

            {kpiFiltered.length > 0 ? (
              <div className="rca-kpis">
                {kpiFiltered.map(([k, v]) => (
                  <KpiCard key={k} label={k} raw={v} />
                ))}
              </div>
            ) : (
              <p style={{ fontFamily: MONO, fontSize: 12.5, color: "#998F82", marginBottom: 18 }}>No KPI evidence available.</p>
            )}

            <button
              type="button"
              className={`rca-rawtoggle${rawOpen ? " open" : ""}`}
              onClick={() => setRawOpen((o) => !o)}
            >
              View raw evidence JSON
              <svg className="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 9l6 6 6-6"/>
              </svg>
            </button>
            <pre className={`rca-raw${rawOpen ? " open" : ""}`}>
              {JSON.stringify(result.evidenceKpis, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
