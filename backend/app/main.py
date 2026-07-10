import traceback

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.utils.errors import AppError

app = FastAPI(title="Worker Monitoring API")


@app.on_event("startup")
async def init_db():
    from app.db import Base, engine
    from app import models  # noqa: F401  (import registers models on Base.metadata)

    Base.metadata.create_all(engine)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": exc.message, "details": exc.details}},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    print(f"Unhandled exception on {request.method} {request.url.path}: {exc}")
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "internal_error", "message": "Something went wrong. Check server logs.", "details": {}}},
    )


@app.get("/api/health")
async def health():
    return {"status": "ok"}


from app.api import ppe, recognize, workers  # noqa: E402

app.include_router(ppe.router, prefix="/api/ppe", tags=["ppe"])
app.include_router(workers.router, prefix="/api/workers", tags=["workers"])
app.include_router(recognize.router, prefix="/api/face", tags=["face"])
