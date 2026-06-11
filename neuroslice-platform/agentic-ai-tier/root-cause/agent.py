from __future__ import annotations

import json
import logging
import os
from pathlib import Path
import sys
from typing import Any, Dict, List, Optional, Sequence, Tuple

from langchain_core.tools import tool

try:
    from langchain_ollama import ChatOllama
except ModuleNotFoundError as exc:  # pragma: no cover - import contract
    raise RuntimeError("langchain-ollama is required. Install langchain-ollama==0.3.x.") from exc

try:
    from shared.service_diagnostics import check_influx_health, check_redis_health
except ModuleNotFoundError:  # local execution from root-cause/
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from shared.service_diagnostics import check_influx_health, check_redis_health

from models import ManualScanResponse
from tools import fetch_influx_kpis_raw, fetch_redis_state_raw

logger = logging.getLogger(__name__)

SUMMARY_PROMPT = """
You are NeuroSlice-RCA, a telecom root-cause analyst.
Use the deterministic evidence and heuristic baseline below to produce a concise final diagnosis.

Rules:
- Do not invent KPI values or entities that are not present in the evidence.
- Keep the heuristic diagnosis unless the supplied evidence clearly supports a more precise explanation.
- Mention uncertainty when influxStatus, redisStatus, or telemetryStatus is not ok.
- Keep recommended actions concrete and operator-ready.
"""


class RCAAgentError(RuntimeError):
    def __init__(
        self,
        message: str,
        diagnostics: Optional[Dict[str, Any]] = None,
        raw_output: Optional[str] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.diagnostics = diagnostics or {}
        self.raw_output = raw_output


def _collect_field_stats(groups: Sequence[Dict[str, Any]], field: str) -> Dict[str, Any]:
    matches = [group for group in groups if isinstance(group, dict) and group.get("field") == field]
    maxima: List[float] = []
    minima: List[float] = []
    trends = set()
    for item in matches:
        try:
            if item.get("max") is not None:
                maxima.append(float(item["max"]))
        except (TypeError, ValueError):
            pass
        try:
            if item.get("min") is not None:
                minima.append(float(item["min"]))
        except (TypeError, ValueError):
            pass
        trend = item.get("trend")
        if trend:
            trends.add(str(trend))
    return {
        "max": max(maxima) if maxima else None,
        "min": min(minima) if minima else None,
        "trends": sorted(trends),
    }


def _round_optional(value: Optional[float], digits: int) -> Optional[float]:
    return round(float(value), digits) if value is not None else None


def _merge_active_faults(influx_payload: Dict[str, Any], redis_payload: Dict[str, Any]) -> List[Dict[str, Any]]:
    combined: List[Dict[str, Any]] = []
    faults = influx_payload.get("faults", {})
    if isinstance(faults, dict):
        for key in ("active_faults", "redis_active_faults"):
            value = faults.get(key, [])
            if isinstance(value, list):
                combined.extend(item for item in value if isinstance(item, dict))

    redis_faults = redis_payload.get("active_faults", [])
    if isinstance(redis_faults, list):
        combined.extend(item for item in redis_faults if isinstance(item, dict))

    deduped: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
    for fault in combined:
        key = (
            str(fault.get("fault_id") or ""),
            str(fault.get("fault_type") or ""),
            str(fault.get("timestamp") or fault.get("activated_at") or ""),
        )
        deduped[key] = fault
    return list(deduped.values())


def build_heuristic_rca(
    *,
    slice_id: str,
    domain: Optional[str],
    time_range: Dict[str, str],
    influx_payload: Dict[str, Any],
    redis_payload: Dict[str, Any],
) -> ManualScanResponse:
    telemetry = influx_payload.get("telemetry", {}) if isinstance(influx_payload, dict) else {}
    telemetry_groups = telemetry.get("groups", []) if isinstance(telemetry, dict) else []
    telemetry_summary = telemetry.get("summary", {}) if isinstance(telemetry, dict) else {}
    groups = telemetry_groups if isinstance(telemetry_groups, list) else []
    summary = telemetry_summary if isinstance(telemetry_summary, dict) else {}

    congestion = _collect_field_stats(groups, "derived_congestionScore")
    rb_util = _collect_field_stats(groups, "kpi_rbUtilizationPct")
    packet_loss = _collect_field_stats(groups, "kpi_packetLossPct")
    latency = _collect_field_stats(groups, "kpi_forwardingLatencyMs")
    health = _collect_field_stats(groups, "derived_healthScore")
    misrouting = _collect_field_stats(groups, "derived_misroutingScore")

    active_faults = _merge_active_faults(influx_payload, redis_payload)
    fault_types = sorted(
        {
            str(item.get("fault_type")).strip()
            for item in active_faults
            if str(item.get("fault_type") or "").strip()
        }
    )

    fault_scores = {
        "ran_congestion": 0.0,
        "packet_loss_spike": 0.0,
        "slice_misrouting": 0.0,
        "edge_overload": 0.0,
        "upf_overload": 0.0,
        "telemetry_gap": 0.0,
        "multifactor": 0.0,
    }

    if "ran_congestion" in fault_types:
        fault_scores["ran_congestion"] += 0.55
    if (congestion["max"] or 0.0) >= 0.8:
        fault_scores["ran_congestion"] += 0.25
    if (rb_util["max"] or 0.0) >= 90.0:
        fault_scores["ran_congestion"] += 0.25

    if "packet_loss_spike" in fault_types:
        fault_scores["packet_loss_spike"] += 0.45
    if (packet_loss["max"] or 0.0) >= 3.0:
        fault_scores["packet_loss_spike"] += 0.30
    if (latency["max"] or 0.0) >= 40.0:
        fault_scores["packet_loss_spike"] += 0.15

    if "slice_misrouting" in fault_types:
        fault_scores["slice_misrouting"] += 0.55
    if (misrouting["max"] or 0.0) >= 0.7:
        fault_scores["slice_misrouting"] += 0.35

    if "edge_overload" in fault_types:
        fault_scores["edge_overload"] += 0.60
    if "upf_overload" in fault_types:
        fault_scores["upf_overload"] += 0.60

    if influx_payload.get("status") == "error" or redis_payload.get("status") == "error":
        fault_scores["telemetry_gap"] += 0.80
    if telemetry.get("status") == "no_data":
        fault_scores["telemetry_gap"] += 0.40

    pressure_signals = sum(
        1
        for value in ((congestion["max"] or 0.0), (packet_loss["max"] or 0.0), (latency["max"] or 0.0))
        if value
    )
    if pressure_signals >= 2 and len(fault_types) >= 2:
        fault_scores["multifactor"] += 0.55

    primary_fault = max(fault_scores.items(), key=lambda item: item[1])[0]

    affected_entities: List[str] = []
    for fault in active_faults:
        raw_entities = fault.get("affected_entities", [])
        if isinstance(raw_entities, list):
            affected_entities.extend(str(entity) for entity in raw_entities if str(entity).strip())

    entities = redis_payload.get("entities", {})
    if isinstance(entities, dict):
        affected_entities.extend(str(entity_id) for entity_id in entities.keys() if str(entity_id).strip())

    top_entities = summary.get("top_anomalous_entities", [])
    if isinstance(top_entities, list):
        for entity in top_entities:
            if isinstance(entity, dict) and entity.get("entity_id"):
                affected_entities.append(str(entity["entity_id"]))
    affected_entities = sorted(set(affected_entities))

    if primary_fault == "ran_congestion":
        summary_text = (
            f"Slice {slice_id} is degraded by RAN congestion, with radio pressure driving QoS erosion in the requested window."
        )
        root_cause = (
            "The strongest signal is RAN congestion: active congestion faults align with elevated "
            "derived_congestionScore and high kpi_rbUtilizationPct."
        )
        recommended_action = [
            "Apply load balancing or admission control on the affected gNB and cell resources.",
            "Temporarily prioritize critical slice scheduling while radio utilization remains elevated.",
            "Validate whether recent demand spikes can be shifted to alternate sectors or neighboring cells.",
        ]
    elif primary_fault == "packet_loss_spike":
        summary_text = f"Slice {slice_id} shows packet-loss-driven degradation with correlated forwarding latency stress."
        root_cause = (
            "Packet loss is the leading hypothesis because active packet-loss faults align with elevated "
            "kpi_packetLossPct and higher forwarding latency."
        )
        recommended_action = [
            "Inspect transport and UPF queues for burst drops or shaping saturation.",
            "Validate QoS consistency between RAN scheduling and downstream forwarding policy.",
            "Apply short-term traffic shaping to stabilize the impacted slice path.",
        ]
    elif primary_fault == "slice_misrouting":
        summary_text = f"Slice {slice_id} shows evidence of path inconsistency or slice misrouting."
        root_cause = (
            "Misrouting is the primary hypothesis because slice_misrouting faults align with an elevated "
            "derived_misroutingScore."
        )
        recommended_action = [
            "Audit recent route, classifier, or policy changes affecting slice path selection.",
            "Verify slice type tagging consistency across RAN, edge, and core domains.",
            "Replay recent anomalous flows to confirm whether steering rules are deterministic.",
        ]
    elif primary_fault == "telemetry_gap":
        summary_text = f"Slice {slice_id} could not be diagnosed confidently because observability inputs are degraded."
        root_cause = (
            "The deterministic pipeline detected missing or failed upstream evidence, so RCA confidence is limited."
        )
        recommended_action = [
            "Verify InfluxDB and Redis connectivity for the root-cause service.",
            "Confirm normalized telemetry is still reaching the telemetry bucket and Redis streams.",
            "Repeat the scan after fresh samples are available in the default 30-minute window.",
        ]
    else:
        summary_text = f"Slice {slice_id} is degraded with multiple stress indicators and no single dominant fault."
        root_cause = (
            "The current evidence suggests a multifactor issue with active faults and KPI stress signals across the slice."
        )
        recommended_action = [
            "Correlate per-entity CPU, queue, and latency counters to isolate the tightest bottleneck.",
            "Audit recent policy or routing changes affecting the impacted slice.",
            "Increase telemetry sampling briefly to sharpen RCA confidence on the next scan.",
        ]

    evidence_kpis: Dict[str, Any] = {
        "requestedDomain": domain or "not_provided",
        "timeRange": time_range,
        "influxStatus": influx_payload.get("status"),
        "redisStatus": redis_payload.get("status"),
        "telemetryStatus": telemetry.get("status"),
        "activeFaultTypes": fault_types,
        "faultScores": {key: round(value, 3) for key, value in fault_scores.items()},
        "primaryFaultHypothesis": primary_fault,
        "peakDerivedCongestionScore": _round_optional(congestion["max"], 4),
        "peakRbUtilizationPct": _round_optional(rb_util["max"], 2),
        "peakPacketLossPct": _round_optional(packet_loss["max"], 2),
        "peakForwardingLatencyMs": _round_optional(latency["max"], 2),
        "minDerivedHealthScore": _round_optional(health["min"], 4),
        "peakDerivedMisroutingScore": _round_optional(misrouting["max"], 4),
        "packetLossTrends": packet_loss["trends"],
        "latencyTrends": latency["trends"],
        "topAnomalousEntities": top_entities[:5] if isinstance(top_entities, list) else [],
        "topBreachedKpis": summary.get("top_breached_kpis", [])[:5] if isinstance(summary, dict) else [],
    }

    return ManualScanResponse(
        summary=summary_text,
        rootCause=root_cause,
        affectedEntities=affected_entities,
        evidenceKpis=evidence_kpis,
        recommendedAction=recommended_action,
    )


class RCAAgentService:
    def __init__(self) -> None:
        self._model = os.getenv("RCA_OLLAMA_MODEL", os.getenv("OLLAMA_MODEL", "qwen2.5:7b-instruct"))
        self._timeout_seconds = float(
            os.getenv("RCA_OLLAMA_TIMEOUT_SECONDS", os.getenv("OLLAMA_TIMEOUT_SECONDS", "60"))
        )
        self._base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
        self._ollama_ready = False
        self._redis_ready = False
        self._influx_ready = False
        self._model_ready = False
        self._last_error: Optional[str] = None
        self._llm: Optional[Any] = None
        self._structured_llm: Optional[Any] = None

    def startup_check(self) -> None:
        self.refresh_dependency_health()
        self._initialize_llm()
        self._ollama_ready = self.verify_tool_calling()
        if not self._ollama_ready and self._last_error is None:
            self._last_error = "Ollama tool-calling self-test failed."
        else:
            self._set_last_error(None)

    def refresh_dependency_health(self) -> None:
        self._influx_ready, influx_error = check_influx_health()
        self._redis_ready, redis_error = check_redis_health()
        self._set_last_error(influx_error or redis_error)

    def _initialize_llm(self) -> None:
        try:
            self._llm = self._build_chat_ollama_llm()
            self._structured_llm = self._llm.with_structured_output(ManualScanResponse)
            self._model_ready = self._verify_structured_output()
            if self._model_ready:
                logger.info("RCA summarizer initialized with model=%s base_url=%s", self._model, self._base_url)
        except Exception as exc:  # noqa: BLE001
            self._llm = None
            self._structured_llm = None
            self._model_ready = False
            self._set_last_error(str(exc))
            logger.exception("Failed to initialize RCA summarizer: %s", exc)

    def _build_chat_ollama_llm(self) -> Any:
        try:
            return ChatOllama(
                base_url=self._base_url,
                model=self._model,
                num_ctx=32768,
                temperature=0.0,
                timeout=self._timeout_seconds,
            )
        except TypeError:
            return ChatOllama(
                base_url=self._base_url,
                model=self._model,
                num_ctx=32768,
                temperature=0.0,
            )

    def verify_tool_calling(self) -> bool:
        if self._llm is None:
            return False

        @tool
        def dummy_health_tool(value: str) -> str:
            """Return the supplied readiness value."""
            return value

        try:
            bound = self._llm.bind_tools([dummy_health_tool])
            response = bound.invoke(
                "Call dummy_health_tool exactly once with value='ready'. Do not answer directly."
            )
            tool_calls = getattr(response, "tool_calls", None) or []
            ready = any(str(call.get("name") or "") == "dummy_health_tool" for call in tool_calls if isinstance(call, dict))
            if not ready:
                self._set_last_error("Ollama tool-calling self-test did not produce the expected tool call.")
            return ready
        except Exception as exc:  # noqa: BLE001
            self._set_last_error(str(exc))
            logger.warning("RCA Ollama tool-calling self-test failed: %s", exc)
            return False

    def _verify_structured_output(self) -> bool:
        if self._structured_llm is None:
            return False

        try:
            result = self._structured_llm.invoke(
                [
                    ("system", "Return a minimal valid ManualScanResponse for a readiness check."),
                    (
                        "human",
                        "Create a readiness response with summary='ready', rootCause='ready', one affected entity, "
                        "one evidence key, and one recommended action.",
                    ),
                ]
            )
            ManualScanResponse.model_validate(result)
            self._set_last_error(None)
            return True
        except Exception as exc:  # noqa: BLE001
            self._set_last_error(str(exc))
            logger.warning("RCA structured-output self-test failed: %s", exc)
            return False

    def analyze_manual_scan(
        self,
        slice_id: str,
        domain: Optional[str],
        time_range: Dict[str, str],
    ) -> ManualScanResponse:
        self.refresh_dependency_health()

        influx_payload = fetch_influx_kpis_raw(slice_id=slice_id, time_range=time_range, domain=domain)
        redis_payload = fetch_redis_state_raw(slice_id=slice_id)
        heuristic = build_heuristic_rca(
            slice_id=slice_id,
            domain=domain,
            time_range=time_range,
            influx_payload=influx_payload,
            redis_payload=redis_payload,
        )

        if not self._model_ready or self._structured_llm is None:
            self.startup_check()
        if not self._model_ready or self._structured_llm is None:
            return heuristic

        try:
            response = self._structured_llm.invoke(
                [
                    ("system", SUMMARY_PROMPT),
                    (
                        "human",
                        json.dumps(
                            {
                                "slice_id": slice_id,
                                "domain": domain or "not_provided",
                                "time_range": time_range,
                                "heuristic_baseline": heuristic.model_dump(),
                                "deterministic_evidence": {
                                    "influx": influx_payload,
                                    "redis": redis_payload,
                                },
                            },
                            ensure_ascii=True,
                        ),
                    ),
                ]
            )
            self._set_last_error(None)
            return ManualScanResponse.model_validate(response)
        except Exception as exc:  # noqa: BLE001
            self._model_ready = False
            self._set_last_error(str(exc))
            logger.warning("RCA summarization failed, using heuristic response: %s", exc)
            return heuristic

    def health_snapshot(self, service_name: str) -> Dict[str, Any]:
        status = "ok" if all((self._ollama_ready, self._redis_ready, self._influx_ready, self._model_ready)) else "degraded"
        return {
            "status": status,
            "service": service_name,
            "ollama_ready": self._ollama_ready,
            "redis_ready": self._redis_ready,
            "influx_ready": self._influx_ready,
            "model_ready": self._model_ready,
            "error": self._last_error,
        }

    def _set_last_error(self, error: Optional[str]) -> None:
        if error:
            self._last_error = error
        elif all((self._ollama_ready, self._redis_ready, self._influx_ready, self._model_ready)):
            self._last_error = None
