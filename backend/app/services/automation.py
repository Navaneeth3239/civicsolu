from __future__ import annotations

import asyncio
import logging
from typing import Any

logger = logging.getLogger("civicsolu.automation")


async def run_automation_loop(store: Any, poll_seconds: int = 60) -> None:
    """Periodically triggers preventive maintenance schedules and complaint SLA escalation checks."""
    interval = max(15, poll_seconds)
    while True:
        try:
            await asyncio.to_thread(store.run_automation_cycle)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("Automation cycle failed: %s", exc)
        await asyncio.sleep(interval)
