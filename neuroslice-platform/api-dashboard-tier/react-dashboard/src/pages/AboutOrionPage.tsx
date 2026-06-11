import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Radio,
  ShieldCheck,
  User,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { OrionLogo } from "@/components/layout/orion-logo";
import { usePageTitle } from "@/hooks/usePageTitle";
import teamPhoto from "@/images/azerty67_png.png";

/* ─── theme-aware tokens (resolve in both light + dark) ─── */
const INK = "var(--ink)";
const INK2 = "var(--ink-secondary)";
const MUTED = "var(--muted)";
const ACCENT = "var(--accent)";
const ACCENT_BLUE = "var(--accent-blue)";
const SURFACE = "var(--surface)";
const CARD_ALT = "var(--card-alt)";
const BORDER = "var(--border)";
const HAIRLINE = "linear-gradient(90deg,transparent,rgba(229,195,142,0.30),transparent)";

/* ─── the observe → anticipate → act loop ─── */
interface LoopStep {
  num: string;
  title: string;
  icon: LucideIcon;
  text: string;
}

const LOOP_STEPS: LoopStep[] = [
  {
    num: "01",
    title: "Observe",
    icon: Activity,
    text: "Ingest and normalize multi-domain telemetry from RAN, EDGE, and CORE into a single shared operational view.",
  },
  {
    num: "02",
    title: "Anticipate",
    icon: Zap,
    text: "AIOps prediction detects congestion, SLA degradation, and slice mismatch risks before incidents escalate.",
  },
  {
    num: "03",
    title: "Act",
    icon: ShieldCheck,
    text: "Coordinate operators and agents through root-cause diagnosis, copilot guidance, and controlled remediation.",
  },
];

const VALUES: { k: string; text: string }[] = [
  {
    k: "Operational continuity",
    text: "Real-time dashboards and alerts minimize blind spots across the network stack.",
  },
  {
    k: "Data-to-decision loop",
    text: "Prediction, explanation, and remediation are integrated to shorten resolution cycles.",
  },
  {
    k: "Responsible scaling",
    text: "Governance workflows support sustainable expansion of AI-driven operations.",
  },
];

/* ─── UN SDG explorer ─── */
interface Goal {
  code: string;
  num: string;
  color: string;
  rgb: string;
  title: string;
  summary: string;
  points: string[];
}

const GOALS: Goal[] = [
  {
    code: "SDG 03",
    num: "03",
    color: "#4C9F38",
    rgb: "76,159,56",
    title: "Good Health & Well-being",
    summary:
      "Resilient digital network operations help keep telemedicine, emergency communications, and critical health data paths continuously available.",
    points: [
      "Early anomaly detection lowers service-interruption risk for healthcare traffic.",
      "Root-cause workflows reduce mean-time-to-recovery for high-priority slices.",
      "SLA supervision supports predictable quality for latency-sensitive medical services.",
    ],
  },
  {
    code: "SDG 09",
    num: "09",
    color: "#FD6925",
    rgb: "253,105,37",
    title: "Industry, Innovation & Infrastructure",
    summary:
      "ORION modernizes telecom infrastructure with AI-assisted observability, agentic operations, and continuous model governance.",
    points: [
      "Unified telemetry and live-state architecture strengthens infrastructure visibility.",
      "MLOps controls support repeatable, auditable innovation cycles.",
      "Agentic copilots assist operators in complex incident triage and action planning.",
    ],
  },
  {
    code: "SDG 11",
    num: "11",
    color: "#FD9D24",
    rgb: "253,157,36",
    title: "Sustainable Cities & Communities",
    summary:
      "Reliable urban connectivity enables safer mobility systems, city services, and inclusive access to digital public infrastructure.",
    points: [
      "National and regional dashboards support coordinated city-scale operations.",
      "Entity-level monitoring helps isolate local degradations before they cascade.",
      "Operational transparency improves trust in connected public services.",
    ],
  },
  {
    code: "SDG 12",
    num: "12",
    color: "#BF8B2E",
    rgb: "191,139,46",
    title: "Responsible Consumption & Production",
    summary:
      "Data-driven operations reduce wasted network resources and encourage responsible infrastructure usage through targeted interventions.",
    points: [
      "Predictive insights help avoid over-provisioning and unnecessary capacity spikes.",
      "Control actions focus remediation where impact is highest.",
      "Lifecycle governance promotes responsible model and artifact management.",
    ],
  },
];

/* ─── team members — replace names/roles with the real team ─── */
const MEMBERS: { name: string; role: string }[] = [
  { name: "Member name", role: "Role" },
  { name: "Member name", role: "Role" },
  { name: "Member name", role: "Role" },
  { name: "Member name", role: "Role" },
  { name: "Member name", role: "Role" },
  { name: "Member name", role: "Role" },
];

const CHIPS: { k: string; v: string }[] = [
  { k: "Institution", v: "ESPRIT" },
  { k: "Track", v: "4DATA" },
  { k: "Academic year", v: "2025 – 2026" },
  { k: "Domain", v: "5G / 6G Telecom AI" },
];

function Hairline() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 h-px"
      style={{ background: HAIRLINE }}
    />
  );
}

function SectionHead({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6">
      <p className="text-[11px] font-medium uppercase tracking-[0.28em]" style={{ color: ACCENT_BLUE }}>
        {eyebrow}
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight" style={{ color: INK }}>
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-7" style={{ color: MUTED }}>
        {description}
      </p>
    </div>
  );
}

export function AboutOrionPage() {
  usePageTitle("About ORION");
  const [active, setActive] = useState(1); // default SDG 09
  const goal = GOALS[active];

  return (
    <div className="mx-auto max-w-[1180px] space-y-16 pb-12">
      {/* ── HERO ── */}
      <header className="relative border-b pb-8" style={{ borderColor: BORDER }}>
        <OrionLogo className="mb-5 w-24" />
        <span
          className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.18em]"
          style={{ borderColor: BORDER, background: CARD_ALT, color: MUTED }}
        >
          <Radio size={14} style={{ color: ACCENT }} />
          Smart Slice · 5G / 6G
        </span>
        <h1
          className="mt-4 flex items-center text-[clamp(40px,6vw,60px)] font-bold leading-[1.02] tracking-tight"
          style={{ color: ACCENT }}
        >
          About ORION
          <span
            className="ml-1 inline-block h-[0.16em] w-[0.16em] rounded-full"
            style={{ background: ACCENT_BLUE, boxShadow: `0 0 16px ${ACCENT_BLUE}` }}
          />
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7" style={{ color: MUTED }}>
          ORION is the NeuroSlice operational-intelligence layer for 5G/6G supervision in Tunisia —
          uniting live observability, AIOps prediction, and agent-assisted response inside one control
          cockpit.
        </p>

        <div
          className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs tracking-wide"
          style={{ color: MUTED }}
        >
          <span className="inline-flex items-center gap-2" style={{ color: INK2 }}>
            <span className="relative inline-flex h-2 w-2">
              <span
                className="orion-live-dot inline-flex h-2 w-2 rounded-full"
                style={{ background: "#56d6a0" }}
              />
            </span>
            System operational
          </span>
          <span className="h-3 w-px" style={{ background: BORDER }} />
          <span>RAN · EDGE · CORE telemetry</span>
          <span className="h-3 w-px" style={{ background: BORDER }} />
          <span>4 UN SDGs supported</span>
        </div>
      </header>

      {/* ── PLATFORM / MISSION ── */}
      <section>
        <SectionHead
          eyebrow="The platform"
          title="From signal to action"
          description="ORION links live telemetry, AI model outputs, and operations — so teams move from situational awareness to validated corrective action without leaving the dashboard."
        />

        <div className="grid gap-4 md:grid-cols-3">
          {LOOP_STEPS.map((step, i) => (
            <div
              key={step.num}
              className="group relative overflow-hidden rounded-2xl border p-6 transition-transform duration-200 hover:-translate-y-1"
              style={{ borderColor: BORDER, background: SURFACE }}
            >
              <Hairline />
              {i < LOOP_STEPS.length - 1 && (
                <span
                  className="absolute -right-3 top-7 z-10 hidden md:flex"
                  style={{ color: MUTED }}
                >
                  <ArrowRight size={22} />
                </span>
              )}
              <span className="text-[13px] tracking-[0.1em]" style={{ color: ACCENT }}>
                {step.num}
              </span>
              <h3 className="mt-3 flex items-center gap-2.5 text-lg font-semibold" style={{ color: INK }}>
                <step.icon size={18} style={{ color: ACCENT }} />
                {step.title}
              </h3>
              <p className="mt-3 text-sm leading-7" style={{ color: MUTED }}>
                {step.text}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-3.5 md:grid-cols-3">
          {VALUES.map((value) => (
            <div
              key={value.k}
              className="rounded-2xl border p-5 transition-colors"
              style={{ borderColor: BORDER, background: "var(--card)" }}
            >
              <p
                className="text-[10.5px] font-medium uppercase tracking-[0.18em]"
                style={{ color: ACCENT_BLUE }}
              >
                {value.k}
              </p>
              <p className="mt-2.5 text-[13px] leading-6" style={{ color: INK2 }}>
                {value.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── UN SDG EXPLORER ── */}
      <section>
        <SectionHead
          eyebrow="Global impact"
          title="ORION × the UN Sustainable Development Goals"
          description="The platform directly supports four goals through measurable operational practice. Select a goal to see how."
        />

        <div className="grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
          {/* goal list */}
          <div className="flex flex-col gap-2.5" role="tablist" aria-label="Sustainable Development Goals">
            {GOALS.map((g, i) => {
              const selected = i === active;
              return (
                <button
                  key={g.code}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActive(i)}
                  className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-2xl border p-4 text-left transition-all duration-200 hover:translate-x-1"
                  style={{
                    borderColor: selected ? `rgba(${g.rgb},0.55)` : BORDER,
                    background: selected
                      ? `linear-gradient(90deg, rgba(${g.rgb},0.13), ${SURFACE} 72%)`
                      : SURFACE,
                  }}
                >
                  <span
                    className="font-mono text-3xl font-semibold leading-none tracking-tight"
                    style={{ color: selected ? g.color : MUTED }}
                  >
                    {g.num}
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-[10.5px] uppercase tracking-[0.2em]" style={{ color: MUTED }}>
                      {g.code}
                    </span>
                    <span
                      className="text-sm font-semibold leading-snug"
                      style={{ color: selected ? INK : INK2 }}
                    >
                      {g.title}
                    </span>
                  </span>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: g.color, boxShadow: `0 0 10px -1px ${g.color}`, opacity: 0.85 }}
                  />
                </button>
              );
            })}
          </div>

          {/* goal detail */}
          <div
            key={active}
            className="orion-fade-swap relative min-h-[340px] overflow-hidden rounded-2xl border p-8"
            style={{ borderColor: BORDER, background: SURFACE }}
          >
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{ background: `linear-gradient(90deg,transparent,rgba(${goal.rgb},0.6),transparent)` }}
            />
            <span
              className="pointer-events-none absolute -top-6 right-0 select-none font-mono text-[170px] font-semibold leading-none tracking-tighter"
              style={{ color: `rgba(${goal.rgb},0.13)` }}
            >
              {goal.num}
            </span>
            <span className="text-[11px] uppercase tracking-[0.22em]" style={{ color: goal.color }}>
              {goal.code}
            </span>
            <h3 className="mt-2 max-w-[88%] text-[22px] font-semibold leading-tight" style={{ color: INK }}>
              {goal.title}
            </h3>
            <p className="mt-4 max-w-[94%] text-sm leading-7" style={{ color: INK2 }}>
              {goal.summary}
            </p>
            <ul className="mt-5 flex flex-col gap-3">
              {goal.points.map((point) => (
                <li key={point} className="flex gap-3 text-[13.5px] leading-6" style={{ color: MUTED }}>
                  <span
                    className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full"
                    style={{ background: goal.color, boxShadow: `0 0 8px -1px ${goal.color}` }}
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── TEAM ── */}
      <section
        className="relative overflow-hidden rounded-2xl border p-8 md:p-10"
        style={{ borderColor: BORDER, background: SURFACE }}
      >
        <Hairline />
        <span
          className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full blur-3xl"
          style={{ background: "rgba(229,195,142,0.10)" }}
        />
        <span
          className="pointer-events-none absolute -bottom-28 left-16 h-60 w-60 rounded-full blur-3xl"
          style={{ background: "rgba(170,203,229,0.10)" }}
        />

        <div className="relative">
          {/* top */}
          <div
            className="flex flex-wrap items-end justify-between gap-6 border-b pb-7"
            style={{ borderColor: BORDER }}
          >
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] uppercase tracking-[0.28em]" style={{ color: ACCENT_BLUE }}>
                The team behind ORION
              </span>
              <span className="text-xl font-semibold" style={{ color: INK }}>
                Smart Slice 5G/6G
              </span>
            </div>
            <img src={teamPhoto} alt="azerty67 · Smart Slice 5G/6G" className="h-14 w-auto flex-none" />
          </div>

          {/* feature */}
          <div className="mt-7 grid items-center gap-8 md:grid-cols-[auto_1fr]">
            <OrionLogo className="w-40" />
            <p className="max-w-xl text-[15px] leading-8" style={{ color: MUTED }}>
              ORION is the capstone project of the{" "}
              <strong style={{ color: INK2, fontWeight: 600 }}>Smart Slice 5G/6G</strong> team at ESPRIT —
              a multidisciplinary group of 4DATA students building the next generation of AI-driven
              telecom supervision platforms.
            </p>
          </div>

          {/* members */}
          <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-5">
            {MEMBERS.map((member, i) => (
              <div key={i} className="flex flex-col items-center gap-3 text-center">
                <div
                  className="flex h-24 w-24 items-center justify-center rounded-full border"
                  style={{ borderColor: BORDER, background: CARD_ALT }}
                >
                  <User size={30} style={{ color: MUTED }} />
                </div>
                <div>
                  <div className="text-[13.5px] font-semibold" style={{ color: INK2 }}>
                    {member.name}
                  </div>
                  <div className="mt-0.5 text-[10px] uppercase tracking-[0.12em]" style={{ color: MUTED }}>
                    {member.role}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* chips */}
          <div className="mt-8 flex flex-wrap gap-3">
            {CHIPS.map((chip) => (
              <div
                key={chip.k}
                className="min-w-[120px] rounded-xl border px-4 py-2.5"
                style={{ borderColor: BORDER, background: "var(--card)" }}
              >
                <p className="text-[9.5px] uppercase tracking-[0.2em]" style={{ color: MUTED }}>
                  {chip.k}
                </p>
                <p className="mt-1 text-sm font-semibold" style={{ color: INK }}>
                  {chip.v}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <p
        className="pt-2 text-center text-[11px] uppercase tracking-[0.16em]"
        style={{ color: MUTED }}
      >
        ORION · Smart Slice 5G/6G · ESPRIT 2025–2026
      </p>
    </div>
  );
}
