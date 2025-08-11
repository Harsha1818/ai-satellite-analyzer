# backend/app/routers/jobs.py

from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import APIRouter, BackgroundTasks, HTTPException
from loguru import logger
from pydantic import BaseModel, Field

# Background worker that actually runs the STAC query
# (defined in training/scripts/stac_fetch.py)
from training.scripts.stac_fetch import run_stac_query


# -------- Router --------
router = APIRouter(prefix="/jobs", tags=["jobs"])


# -------- Models --------
class JobRequest(BaseModel):
    """Request payload to create a STAC job."""
    aoi: Dict[str, Any] = Field(..., description="GeoJSON Feature or Geometry")
    start_date: date
    end_date: date
    max_cloud: int = Field(20, ge=0, le=100)
    collection: str = Field("sentinel-2-l2a", description="STAC collection id")


class JobResponse(BaseModel):
    job_id: str
    status: str = "queued"
    message: Optional[str] = None


# -------- Endpoints --------
@router.post("", response_model=JobResponse)
def create_job(req: JobRequest, bg: BackgroundTasks) -> JobResponse:
    """
    Queue a STAC search job. The background task will write a manifest JSON to
    training/data/<job_id>_manifest.json
    """
    if req.start_date > req.end_date:
        raise HTTPException(status_code=400, detail="start_date must be <= end_date")

    job_id = f"job-{req.start_date}-{req.end_date}"
    logger.info(f"Received job {job_id}")

    # Kick off background STAC query
    bg.add_task(
        run_stac_query,
        job_id=job_id,
        aoi_geojson=req.aoi,
        start=str(req.start_date),
        end=str(req.end_date),
        max_cloud=req.max_cloud,
        collection=req.collection,
    )

    return JobResponse(job_id=job_id, status="queued", message="Job accepted")


@router.get("/{job_id}/manifest")
def get_manifest(job_id: str) -> Dict[str, Any]:
    """
    Return the JSON manifest for a completed job.
    """
    path = Path("training/data") / f"{job_id}_manifest.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="manifest not found (job may still be running)")
    try:
        return path.read_text()
    except Exception as e:
        logger.exception(f"Failed to read manifest for {job_id}: {e}")
        raise HTTPException(status_code=500, detail="failed to read manifest") from e
