import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ShieldCheck,
  Brain,
  BarChart2,
  ScanSearch,
  GitBranch,
  ChevronDown,
  Scale,
} from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { usePageTitle } from "@/hooks/usePageTitle";
import {
  getXaiFigures,
  getXaiFigureObjectUrl,
  getFairnessMetrics,
  type XaiModelFigures,
  type FairnessMetrics,
} from "@/api/mlopsApi";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY   = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE   = "rgba(36,31,27,0.72)";
const C_BORDER    = "rgba(255,255,255,0.06)";
const C_MUTED     = "#998F82";
const C_INK       = "#EBE0DA";

// ---------------------------------------------------------------------------
// Static metadata
// ---------------------------------------------------------------------------

const FIGURE_LABELS: Record<string, string> = {
  "confusion_matrix.png":      "Confusion Matrix",
  "roc_curve.png":             "ROC Curve",
  "feature_importance.png":    "Feature Importance",
  "shap_global_importance.png":"SHAP Global Importance",
  "prediction_vs_actual.png":  "Prediction vs Actual",
  "residuals_distribution.png":"Residuals Distribution",
  "train_loss_curve.png":      "Training Loss Curve",
  "val_mae_curve.png":         "Validation MAE Curve",
};

const MODEL_DISPLAY: Record<
  string,
  { label: string; badge: string; borderColor: string; bg: string; color: string; icon: typeof Brain }
> = {
  sla_5g:        { label: "SLA Adherence · 5G",          badge: "XGBoost · Binary",     borderColor: "rgba(52,211,153,0.25)", bg: "rgba(52,211,153,0.08)", color: "#86efac", icon: ShieldCheck },
  sla_6g:        { label: "SLA Adherence · 6G",          badge: "XGBoost · Binary",     borderColor: "rgba(52,211,153,0.25)", bg: "rgba(52,211,153,0.08)", color: "#86efac", icon: ShieldCheck },
  congestion_5g: { label: "Congestion Detection · 5G",   badge: "BiLSTM · Classifier",  borderColor: "rgba(251,146,60,0.25)", bg: "rgba(251,146,60,0.08)", color: "#fdba74", icon: Brain },
  congestion_6g: { label: "Congestion Forecasting · 6G", badge: "LSTM · Regression",    borderColor: "rgba(229,195,142,0.25)", bg: "rgba(229,195,142,0.08)", color: "#E5C38E", icon: Brain },
  slice_type_5g: { label: "Slice Classification · 5G",   badge: "LightGBM · Multiclass",borderColor: "rgba(170,203,229,0.25)", bg: "rgba(170,203,229,0.08)", color: "#AACBE5", icon: GitBranch },
  slice_type_6g: { label: "Slice Classification · 6G",   badge: "XGBoost · Multiclass", borderColor: "rgba(167,139,250,0.25)", bg: "rgba(167,139,250,0.08)", color: "#c4b5fd", icon: GitBranch },
};

const FIGURE_ORDER = [
  "shap_global_importance.png",
  "feature_importance.png",
  "confusion_matrix.png",
  "roc_curve.png",
  "prediction_vs_actual.png",
  "residuals_distribution.png",
  "train_loss_curve.png",
  "val_mae_curve.png",
];

// ---------------------------------------------------------------------------
// Colour scale: 0 → red, 0.5 → yellow, 1 → green  (HSL)
// ---------------------------------------------------------------------------
function metricColor(value: number): string {
  const v = Math.max(0, Math.min(1, value));
  const hue = Math.round(v * 120);
  return `hsl(${hue}, 72%, 42%)`;
}

// ---------------------------------------------------------------------------
// Fairness heatmap
// ---------------------------------------------------------------------------

function FairnessHeatmap({ modelName }: { modelName: string }) {
  const query = useQuery<FairnessMetrics>({
    queryKey: ["mlops", "xai", "fairness", modelName],
    queryFn: () => getFairnessMetrics(modelName),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  if (query.isLoading) {
    return (
      <div
        className="h-28 animate-pulse rounded-xl border"
        style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
      />
    );
  }

  if (query.isError || !query.data) {
    return (
      <p className="text-xs italic" style={{ color: C_MUTED }}>
        Fairness metrics not available yet — re-train the model to generate them.
      </p>
    );
  }

  const { classes, precision, recall, f1 } = query.data;
  const METRICS = [
    { key: "precision", label: "Precision", values: precision },
    { key: "recall",    label: "Recall",    values: recall },
    { key: "f1",        label: "F1",        values: f1 },
  ];

  return (
    <div className="overflow-x-auto rounded-xl border" style={{ borderColor: C_BORDER }}>
      <table className="w-full min-w-[320px] text-xs">
        <thead>
          <tr className="border-b" style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}>
            <th className="px-3 py-2 text-left font-medium" style={{ color: C_MUTED }}>Metric</th>
            {classes.map((cls) => (
              <th key={cls} className="px-3 py-2 text-center font-medium" style={{ color: C_MUTED }}>
                {cls}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {METRICS.map(({ key, label, values }) => (
            <tr key={key} className="border-b last:border-0" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
              <td className="px-3 py-2 font-semibold" style={{ color: C_INK }}>{label}</td>
              {values.map((v, idx) => (
                <td key={idx} className="px-3 py-2 text-center">
                  <span
                    className="inline-block min-w-[3.5rem] rounded-md px-2 py-1 font-mono text-[11px] font-semibold text-white"
                    style={{ backgroundColor: metricColor(v) }}
                  >
                    {(v * 100).toFixed(1)}%
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Authenticated image component
// ---------------------------------------------------------------------------

function XaiFigure({ modelName, figure }: { modelName: string; figure: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let current = true;
    let objUrl: string | null = null;

    getXaiFigureObjectUrl(modelName, figure)
      .then((url) => {
        if (!current) { URL.revokeObjectURL(url); return; }
        objUrl = url;
        setSrc(url);
      })
      .catch(() => { if (current) setError(true); });

    return () => {
      current = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [modelName, figure]);

  if (error) {
    return (
      <div
        className="flex h-40 items-center justify-center rounded-xl border text-xs"
        style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)", color: C_MUTED }}
      >
        Figure unavailable
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className="h-40 animate-pulse rounded-xl border"
        style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
      />
    );
  }

  return (
    <img
      src={src}
      alt={FIGURE_LABELS[figure] ?? figure}
      className="w-full rounded-xl object-contain"
    />
  );
}

// ---------------------------------------------------------------------------
// Per-model accordion card
// ---------------------------------------------------------------------------

function ModelCard({ model }: { model: XaiModelFigures }) {
  const [open, setOpen] = useState(true);
  const [fairnessOpen, setFairnessOpen] = useState(true);
  const meta = MODEL_DISPLAY[model.model_name];
  const Icon = meta?.icon ?? ScanSearch;

  const sortedFigures = [...model.figures].sort((a, b) => {
    const ai = FIGURE_ORDER.indexOf(a);
    const bi = FIGURE_ORDER.indexOf(b);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });

  const hasFairness = model.has_fairness ?? false;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border"
      style={{ background: C_SURFACE, borderColor: C_BORDER }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />

      {/* Header */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition"
        style={{ background: "transparent" }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.02)")}
        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ background: meta?.bg ?? "rgba(229,195,142,0.08)", color: meta?.color ?? C_PRIMARY }}
          >
            <Icon size={18} />
          </div>
          <div>
            <p className="font-semibold" style={{ color: C_INK }}>{meta?.label ?? model.model_name}</p>
            <p className="mt-0.5 text-xs" style={{ color: C_MUTED }}>
              run {model.run_id.slice(0, 8)}&hellip;
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {meta && (
            <span
              className="hidden rounded-full border px-2.5 py-0.5 text-[10px] font-semibold sm:inline-flex"
              style={{ borderColor: meta.borderColor, background: meta.bg, color: meta.color }}
            >
              {meta.badge}
            </span>
          )}
          <ChevronDown
            size={16}
            className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
            style={{ color: C_MUTED }}
          />
        </div>
      </button>

      {open && (
        <div className="space-y-5 px-5 pb-5">
          {sortedFigures.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {sortedFigures.map((fig) => (
                <div key={fig} className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-[0.18em]" style={{ color: C_MUTED }}>
                    {FIGURE_LABELS[fig] ?? fig}
                  </p>
                  <XaiFigure modelName={model.model_name} figure={fig} />
                </div>
              ))}
            </div>
          )}

          {hasFairness && (
            <div className="space-y-3">
              <button
                onClick={() => setFairnessOpen((v) => !v)}
                className="flex w-full items-center gap-2 text-left"
              >
                <Scale size={14} style={{ color: C_PRIMARY }} className="shrink-0" />
                <span className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: C_INK }}>
                  Fairness — Per-Class Metrics
                </span>
                <ChevronDown
                  size={13}
                  className={`ml-auto transition-transform ${fairnessOpen ? "rotate-180" : ""}`}
                  style={{ color: C_MUTED }}
                />
              </button>
              {fairnessOpen && <FairnessHeatmap modelName={model.model_name} />}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function TrustworthyAiPage() {
  usePageTitle("Trustworthy AI");

  const query = useQuery({
    queryKey: ["mlops", "xai", "figures"],
    queryFn: getXaiFigures,
    staleTime: 5 * 60 * 1000,
  });

  const sorted = (query.data ?? []).sort((a, b) => {
    const order = Object.keys(MODEL_DISPLAY);
    const ai = order.indexOf(a.model_name);
    const bi = order.indexOf(b.model_name);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <div
        className="flex flex-col gap-4 border-b pb-6"
        style={{ borderColor: C_BORDER }}
      >
        <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: C_SECONDARY }}>
          Trustworthy AI
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>
          XAI Model Explainability
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6" style={{ color: C_MUTED }}>
          SHAP attributions, feature importances, confusion matrices and performance curves — exported from the last
          MLflow training run for every model.
        </p>
      </div>

      {/* ── TAI principles banner ── */}
      <div
        className="relative overflow-hidden rounded-2xl border p-5"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: ScanSearch,
              title: "Transparency",
              body: "Every prediction is grounded in SHAP-ranked feature attributions auditable by operators.",
              color: C_PRIMARY,
            },
            {
              icon: Scale,
              title: "Fairness",
              body: "Per-class precision · recall · F1 heatmaps expose differential performance across network slice types (eMBB / URLLC / mMTC).",
              color: C_SECONDARY,
            },
            {
              icon: BarChart2,
              title: "Accountability",
              body: "All figures and fairness metrics are versioned inside MLflow and stored in MinIO — permanently tied to the exact training run.",
              color: "#86efac",
            },
          ].map(({ icon: Icon, title, body, color }) => (
            <div key={title} className="flex gap-3">
              <div className="mt-0.5 shrink-0" style={{ color }}>
                <Icon size={16} />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: C_INK }}>{title}</p>
                <p className="mt-1 text-xs leading-5" style={{ color: C_MUTED }}>{body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Fairness colour legend ── */}
      <div
        className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5"
        style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
      >
        <Scale size={13} style={{ color: C_MUTED }} className="shrink-0" />
        <span className="text-xs" style={{ color: C_MUTED }}>Fairness heatmap colour scale:</span>
        {[
          { label: "≥ 90 %", bg: metricColor(0.95) },
          { label: "70–89 %", bg: metricColor(0.75) },
          { label: "50–69 %", bg: metricColor(0.55) },
          { label: "< 50 %", bg: metricColor(0.2) },
        ].map(({ label, bg }) => (
          <div key={label} className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: bg }} />
            <span className="text-xs" style={{ color: C_INK }}>{label}</span>
          </div>
        ))}
      </div>

      {/* ── Content ── */}
      {query.isLoading && (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border"
              style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.02)" }}
            />
          ))}
        </div>
      )}

      {query.isError && (
        <EmptyState
          title="XAI figures unavailable"
          description="The backend could not retrieve figures from MLflow. Make sure MLFLOW_TRACKING_URI is set to an HTTP address and models have been trained at least once."
        />
      )}

      {query.isSuccess && sorted.length === 0 && (
        <EmptyState
          title="No XAI figures yet"
          description="Train at least one model — SHAP attributions, evaluation figures, and fairness metrics will appear here automatically."
        />
      )}

      {query.isSuccess && sorted.length > 0 && (
        <div className="space-y-4">
          {sorted.map((model) => (
            <ModelCard key={model.model_name} model={model} />
          ))}
        </div>
      )}
    </div>
  );
}
