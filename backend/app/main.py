from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger
from .routers import jobs  # <-- add this import

app = FastAPI(title="AI-PoweredSatellite Image Analyzer API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(jobs.router)  # <-- add this

@app.get("/health")
def health():
    logger.info("health check ok")
    return {"ok": True}
