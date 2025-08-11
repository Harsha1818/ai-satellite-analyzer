from pystac_client import Client
import planetary_computer as pc
from shapely.geometry import shape, mapping
from loguru import logger
import json
from pathlib import Path

def run_stac_query(job_id: str, aoi_geojson: dict, start: str, end: str,
                   max_cloud: int = 20, collection: str = "sentinel-2-l2a"):
    """
    Query STAC and save a manifest of asset URLs for the job.
    Output: training/data/{job_id}_manifest.json
    """
    try:
        # validate polygon
        geom = shape(aoi_geojson["geometry"] if "geometry" in aoi_geojson else aoi_geojson)
        if not geom.is_valid:
            raise ValueError("Invalid AOI geometry")

        bbox = geom.bounds
        cat = Client.open("https://planetarycomputer.microsoft.com/api/stac/v1")
        search = cat.search(
            collections=[collection],
            bbox=bbox,
            datetime=f"{start}/{end}",
            query={"eo:cloud_cover": {"lt": max_cloud}}
        )
        items = list(search.get_items())
        logger.info(f"[{job_id}] STAC items found: {len(items)}")

        # sign & keep useful asset hrefs (e.g., visual & bands)
        signed_items = []
        for it in items:
            it = pc.sign(it)
            assets = it.assets
            # keep a few common assets; you can expand this list
            keep = {k: v.href for k, v in assets.items() if k in ("B02", "B03", "B04", "B08", "visual", "SCL")}
            signed_items.append({
                "id": it.id,
                "datetime": it.datetime.isoformat() if it.datetime else None,
                "bbox": it.bbox,
                "assets": keep
            })

        out = Path("training/data") / f"{job_id}_manifest.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        with open(out, "w") as f:
            json.dump({"job_id": job_id, "items": signed_items}, f, indent=2)
        logger.info(f"[{job_id}] Manifest written to {out}")

    except Exception as e:
        logger.exception(f"[{job_id}] STAC query failed: {e}")
