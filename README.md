# NeuroSlice — Real-time AIOps platform for 5G/6G network slicing

> 🏆 **1st prize, ESPRIT "Bal des Projets"** · 📄 **Paper accepted at IEEE WiMob 2026** · 👥 Team project, PI 4DATA, ESPRIT (2025–2026)

NeuroSlice is an end-to-end, event-driven **AIOps platform** for 5G/6G network slicing. It ingests network telemetry in real time, detects congestion, SLA risks and slice anomalies with ML models served in production, raises human-in-the-loop alerts, retrains models automatically when data drifts, and assists operators with **LLM agents** (root-cause analysis and copilot) running **100 % on-premise**.

> ℹ️ The telemetry is **simulated** (Core, Edge and RAN simulators with a fault-injection engine), so the whole platform runs locally with Docker Compose.

## 🎯 Key results (project report, simulated telemetry)

| Component | Result |
|---|---|
| Congestion prediction (Bi-LSTM) | AUC-ROC **0.992** |
| SLA-risk scoring (XGBoost) | AUC-ROC **0.889** |
| Misrouting detection (modelling phase) | Accuracy **93.85 %** |
| Real-time inference | FP16 **ONNX**, **< 100 ms** per prediction, hot reload of promoted models |
| Continuous training | Drift-triggered retraining (Alibi Detect, MLflow, MinIO): reaction in **< 5 min** instead of 7 days with schedule-only retraining |
| Root-cause analysis agent (LangChain + local Qwen 2.5) | Report in **310 s** vs ~**1,560 min** of manual investigation, on the simulated fault scenarios |

## 🏗️ Architecture

```mermaid
flowchart LR
    SIM["Simulation tier<br/>Core · Edge · RAN + fault engine"] --> ING["Ingestion tier<br/>VES & NETCONF adapters · normalizer"]
    ING --> BUS[("Redis Streams · Kafka")]
    BUS --> AIOPS["AIOps tier<br/>congestion · SLA · slice classification<br/>FP16 ONNX models"]
    AIOPS --> CTRL["Control tier<br/>alert management · policy control<br/>(human-in-the-loop)"]
    AIOPS --> AGENTS["Agentic AI tier<br/>RCA agent · Copilot<br/>LangChain + Ollama"]
    CTRL --> API["API & dashboard tier<br/>BFF · auth · Kong · React"]
    AGENTS --> API
    AIOPS --> DRIFT["Drift monitors"]
    DRIFT --> MLOPS["MLOps tier<br/>training · MLflow · MinIO<br/>ONNX export · promotion"]
    MLOPS -->|promoted models| AIOPS
    BUS -.-> OBS["Observability<br/>InfluxDB · Prometheus · Grafana · ELK"]
```

## 🛠️ Tech stack

**Streaming & data:** Redis Streams, Kafka, InfluxDB, PostgreSQL · **ML / DL:** LightGBM, XGBoost, Bi-LSTM, scikit-learn · **Serving:** ONNX Runtime (FP16), FastAPI · **MLOps:** MLflow, MinIO, Alibi Detect, Makefile pipelines, GitHub Actions · **LLM agents:** LangChain, Ollama (Qwen 2.5) · **Platform:** Docker Compose, Kong, React · **Observability:** Prometheus, Grafana, ELK

## 🚀 Quick start

```bash
cd neuroslice-platform/infrastructure
docker compose up --build
# Dashboard: http://localhost:5173  ·  API: http://localhost:8000  ·  Grafana: http://localhost:3000
```

More profiles (MLOps, drift detection) and all service URLs are listed in the technical documentation below.

## 👥 Team

Ahmed Bouhlel · Rayen Sebai · Mouhamed Dhia Chaouachi · **Fourat Hamdi** · Mouhamed Aziz Weslati · Mouhamed Aziz Boughanmi

Group project of the PI DATA program (4th year, ESPRIT School of Engineering). The original team repository is [rayen-sebai-1/ESPRIT-PI-4DATA-2526-Smart-Slice-5G-6G](https://github.com/rayen-sebai-1/ESPRIT-PI-4DATA-2526-Smart-Slice-5G-6G); this copy keeps its full commit history.

---

## 📚 Technical documentation — Smart Slice 5G/6G

Last verified: 2026-04-30.

This repository contains the current NeuroSlice workspace: an end-to-end local 5G/6G network-slicing platform with simulation, ingestion, online AIOps, a dashboard/API stack, observability, agentic assistance services, and an offline MLOps project.

### Scenario B Validation Scope (Current)

- Active validation target: Docker Compose local PoC (`neuroslice-platform/infrastructure/docker-compose.yml`)
- Explicitly out of scope in the current validation cycle: `agentic-ai-tier`
- Explicitly deferred/future in current validation cycle: `misrouting-detector`
- Agentic AI tier is implemented but excluded from current Scenario B validation scope.

### Repository Layout

- `neuroslice-platform/`: runnable platform code, Docker Compose runtime, service tiers, and the MLOps project
- `report/`: project report assets, including `Rapport_PI_modeling_phase.pdf`

### Current Platform

Implemented tiers:

- `simulation-tier`: Core, Edge, and RAN simulators plus a fault engine
- `ingestion-tier`: VES and NETCONF adapters, normalizer, telemetry exporter, and shared models
- `aiops-tier`: congestion, SLA, and slice-classification workers, plus optional Scenario B `aiops-drift-monitor` using Alibi Detect MMD
- `api-dashboard-tier`: public BFF (with Redis Live State endpoints), auth service, dashboard backend, Kong gateway, and React dashboard
- `agentic-ai-tier`: root-cause and copilot agent services backed by Ollama/LangChain
- `control-tier`: deterministic alert management and policy-control services with human-in-the-loop lifecycle and Redis-simulated actuation
- `infrastructure`: integrated Docker Compose runtime
- `mlops-tier/batch-orchestrator`: preprocessing, training, MLflow, ONNX export, FP16 conversion, promotion, tests, and reports

### Runtime Flow

1. Simulators produce Core, Edge, and RAN telemetry.
2. `adapter-ves` and `adapter-netconf` receive raw payloads and publish to `stream:raw.ves` and `stream:raw.netconf`.
3. `normalizer` writes canonical telemetry to `stream:norm.telemetry`, Redis entity state (`entity:{entity_id}`), and Kafka topic `telemetry-norm`.
4. AIOps workers consume `stream:norm.telemetry` and emit congestion, SLA, and slice-classification events.
5. Default `mlops-drift-monitor` watches anomaly bursts on `events.anomaly` and can trigger the offline MLOps pipeline through `mlops-runner`.
6. Optional `aiops-drift-monitor` (profile `drift`) consumes `stream:norm.telemetry`, publishes `events.drift`, and stores latest drift state under `aiops:drift:*`.
7. `online-evaluator` computes rolling runtime metrics (accuracy/precision/recall/F1) from prediction streams and Scenario B pseudo-ground-truth and publishes `events.evaluation`.
8. AIOps workers load production models from `models/promoted/{model_name}/current/model_fp16.onnx` and hot reload when `metadata.json` changes.
9. `api-bff-service` exposes KPI, AIOps, Live State, SSE, fault/scenario, network insights, feature-view, drift-status, and evaluation endpoints.
10. `auth-service`, `dashboard-backend`, `kong-gateway`, and `react-dashboard` serve the protected dashboard, including runtime service flag controls.
11. `root-cause` and `copilot-agent` provide optional operator-assistance APIs.
12. `alert-management` normalizes AIOps events into lifecycle-managed alerts.
13. `policy-control` converts unresolved alerts into operator-approved remediation recommendations and applies simulated Redis actuations.
14. InfluxDB, Prometheus, and Grafana expose telemetry and runtime views.

### Quick Start

```bash
cd neuroslice-platform/infrastructure
docker compose up --build
```

Optional integrated MLOps services:

```bash
cd neuroslice-platform/infrastructure
docker compose --profile mlops up --build
```

Optional drift detection:

```bash
cd neuroslice-platform/infrastructure
docker compose --profile drift up --build
```

Manual offline training/promotion worker:

```bash
cd neuroslice-platform/infrastructure
docker compose --profile mlops --profile mlops-worker run --rm mlops-worker
```

### Default URLs

- Public API/BFF: `http://localhost:8000`
- Auth/dashboard gateway: `http://localhost:8008`
- React dashboard: `http://localhost:5173`
- React live-state overview: `http://localhost:5173/live-state`
- VES adapter: `http://localhost:7001`
- NETCONF adapter: `http://localhost:7002`
- Fault engine: `http://localhost:7004`
- Root-cause agent: `http://localhost:7005`
- Copilot agent: `http://localhost:7006`
- Alert management: `http://localhost:7010`
- Policy control: `http://localhost:7011`
- aiops-drift-monitor API/metrics: `http://localhost:7012` with `drift` profile
- mlops-drift-monitor: internal-only service (`mlops-drift-monitor:8030` on the Compose network; no host-published port)
- Grafana: `http://localhost:3000`
- InfluxDB: `http://localhost:8086`
- MLflow UI: `http://localhost:5000` with `mlops` profile
- MinIO API: `http://localhost:9000` with `mlops` profile
- MinIO console: `http://localhost:9001` with `mlops` profile
- MLOps API: `http://localhost:8010` with `mlops` profile
- Elasticsearch: `http://localhost:9200` with `mlops` profile
- Kibana: `http://localhost:5601` with `mlops` profile

Local development admin account:

- email: `admin@neuroslice.tn`
- password: `change-me-now`

Change these defaults before using the stack outside local development.

### Model Deployment Contract

Training exports `model.onnx`, converts it to `model_fp16.onnx`, and promotes selected models into:

```text
models/promoted/{model_name}/{version}/model.onnx
models/promoted/{model_name}/{version}/model_fp16.onnx
models/promoted/{model_name}/current/model.onnx
models/promoted/{model_name}/current/model_fp16.onnx
models/promoted/{model_name}/current/metadata.json
models/promoted/{model_name}/current/version.txt
models/promoted/{model_name}/current/drift_reference.npz
models/promoted/{model_name}/current/drift_feature_schema.json
```

AIOps services mount `mlops-tier/batch-orchestrator/models` as `/mlops/models:ro` and load from the promoted `current/` directory. They poll metadata with `MODEL_POLL_INTERVAL_SEC` and reload ONNX Runtime sessions without container restarts.

### Documentation Map

- Platform overview: `neuroslice-platform/README.md`
- Infrastructure runtime: `neuroslice-platform/infrastructure/README.md`
- Simulation tier: `neuroslice-platform/simulation-tier/README.md`
- Ingestion tier: `neuroslice-platform/ingestion-tier/README.md`
- AIOps tier: `neuroslice-platform/aiops-tier/README.md`
- API and dashboard tier: `neuroslice-platform/api-dashboard-tier/README.md`
- Control tier: `neuroslice-platform/control-tier/README.md`
- Agentic AI tier: `neuroslice-platform/agentic-ai-tier/README.md`
- MLOps tier: `neuroslice-platform/mlops-tier/README.md`
- Batch orchestrator: `neuroslice-platform/mlops-tier/batch-orchestrator/README.md`
- Observability: `neuroslice-platform/infrastructure/observability/README.md`
- Scenario B drift design: `neuroslice-platform/SCENARIO_B_DRIFT_DETECTION.md`

### Runbook

- Scenario B runbook folder: `RUNBOOK/`
- Start here: `RUNBOOK/00_OVERVIEW.md`

### Contributors

- Ahmed Bouhlel
- Rayen Sebai
- Mouhamed Dhia Chaouachi
- Fourat Hamdi
- Mouhamed Aziz Weslati
- Mouhamed Aziz Boughanmi
