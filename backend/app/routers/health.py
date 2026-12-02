from __future__ import annotations

from fastapi import APIRouter, Request

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check(request: Request) -> dict[str, str]:
    store = getattr(request.app.state, "store", None)
    db_status = "ok"
    if store is not None:
        try:
            ok = store.health_check()
            db_status = "ok" if ok else "degraded"
        except Exception:
            db_status = "degraded"
    return {"status": "ok", "database": db_status}
