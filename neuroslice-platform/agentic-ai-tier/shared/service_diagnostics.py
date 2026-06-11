from __future__ import annotations

import os
from typing import Optional, Tuple

from .data_access import InfluxDBClient, LOCAL_DEV_INFLUX_TOKEN, RedisStateClient


def check_redis_health() -> Tuple[bool, Optional[str]]:
    try:
        client = RedisStateClient()._connect()
        client.ping()
        return True, None
    except Exception as exc:  # noqa: BLE001
        return False, str(exc)


def check_influx_health() -> Tuple[bool, Optional[str]]:
    if InfluxDBClient is None:
        return False, "influxdb-client is not installed in this environment."

    client = None
    url = os.getenv("INFLUXDB_URL", "http://influxdb:8086")
    token = os.getenv("INFLUXDB_TOKEN") or LOCAL_DEV_INFLUX_TOKEN
    org = os.getenv("INFLUXDB_ORG", "neuroslice")

    try:
        client = InfluxDBClient(url=url, token=token, org=org, timeout=5_000)

        if hasattr(client, "ping"):
            ping_result = client.ping()
            if ping_result is False:
                return False, "InfluxDB ping returned false."
            return True, None

        health_api = getattr(client, "health", None)
        if callable(health_api):
            health = health_api()
            status = str(getattr(health, "status", "")).lower()
            if status in {"pass", "healthy", "ok"}:
                return True, None
            return False, f"InfluxDB health status={status or 'unknown'}"

        client.query_api().query(org=org, query="buckets() |> limit(n: 1)")
        return True, None
    except Exception as exc:  # noqa: BLE001
        return False, str(exc)
    finally:
        if client is not None:
            client.close()
