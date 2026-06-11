from __future__ import annotations

import logging
from typing import Dict

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
import uvicorn

from agent import RCAAgentError, RCAAgentService
from models import ManualScanRequest, ManualScanResponse, RCAErrorResponse, ServiceHealthResponse

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(levelname)s %(message)s")

app = FastAPI(
    title="NeuroSlice Root Cause Agent",
    version="1.0.0",
    description="Manual RCA scanning service powered by a deterministic pipeline and Ollama summarization.",
)

agent_service = RCAAgentService()


@app.on_event("startup")
def startup_event() -> None:
    agent_service.startup_check()


@app.exception_handler(RCAAgentError)
async def handle_rca_agent_error(_: Request, exc: RCAAgentError) -> JSONResponse:
    diagnostics = dict(exc.diagnostics or {})
    if exc.raw_output:
        diagnostics["raw_agent_output"] = exc.raw_output

    payload = RCAErrorResponse(
        error="SERVICE_UNAVAILABLE",
        message=exc.message,
        diagnostics=diagnostics or None,
    )
    return JSONResponse(status_code=503, content=payload.model_dump(exclude_none=True))


@app.exception_handler(Exception)
async def handle_unexpected_error(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled RCA service error: %s", exc)
    payload = RCAErrorResponse(
        error="INTERNAL_SERVER_ERROR",
        message="Unexpected RCA service failure.",
    )
    return JSONResponse(status_code=500, content=payload.model_dump(exclude_none=True))


@app.get("/health", response_model=ServiceHealthResponse)
def health() -> Dict[str, object]:
    agent_service.refresh_dependency_health()
    return agent_service.health_snapshot(service_name="root-cause-service")


@app.post(
    "/internal/rca/manual-scan",
    response_model=ManualScanResponse,
    responses={
        503: {"model": RCAErrorResponse, "description": "Ollama/agent failure with diagnostics"},
        500: {"model": RCAErrorResponse, "description": "Unexpected RCA service failure"},
    },
)
def manual_scan(request: ManualScanRequest) -> ManualScanResponse:
    try:
        return agent_service.analyze_manual_scan(
            slice_id=request.slice_id,
            domain=request.domain.value if request.domain else None,
            time_range=request.time_range.model_dump(),
        )
    except RCAAgentError as exc:
        raise exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Unexpected error while processing manual RCA scan: %s", exc)
        raise HTTPException(status_code=500, detail="Unexpected RCA service failure.") from exc


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=7005, log_level="info")
