# AI-PoweredSatellite Image Analyzer

End-to-end geospatial AI pipeline:
- STAC ingestion (HLS/Sentinel/Landsat)
- Preprocessing (reproject, cloud mask, tiling)
- Segmentation (UNet++ baseline; ViT/SegFormer optional)
- Inference + temporal change detection
- FastAPI service
- React + MapLibre/Leaflet web viewer
