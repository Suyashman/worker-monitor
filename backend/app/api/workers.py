import shutil
import uuid

import cv2
import numpy as np
from fastapi import APIRouter, File, Form, UploadFile
from fastapi.responses import FileResponse

from app.config import ENROLL_PHOTOS_DIR
from app.db import SessionLocal
from app.detection import face_id
from app.models import FaceEmbedding, Worker
from app.schemas.workers import WorkerListResponse, WorkerOut
from app.utils.errors import AppError, NoFaceDetectedError, WorkerNotFoundError
from app.utils.file_ops import safe_path_join

router = APIRouter()


def _to_out(worker: Worker, rejected_count: int = 0) -> WorkerOut:
    thumbnail_url = None
    if worker.embeddings:
        thumbnail_url = f"/api/workers/{worker.id}/photos/{worker.embeddings[0].photo_path.split('/', 1)[1]}"
    return WorkerOut(
        id=worker.id,
        name=worker.name,
        enrolled_at=worker.enrolled_at,
        photo_count=len(worker.embeddings),
        thumbnail_url=thumbnail_url,
        rejected_count=rejected_count,
    )


@router.get("", response_model=WorkerListResponse)
async def list_workers():
    with SessionLocal() as session:
        workers = session.query(Worker).order_by(Worker.enrolled_at.desc()).all()
        return WorkerListResponse(workers=[_to_out(w) for w in workers])


@router.post("", response_model=WorkerOut)
async def enroll_worker(
    name: str = Form(...),
    photos: list[UploadFile] = File(...),
):
    name = name.strip()
    if not name:
        raise AppError("Worker name is required")
    if len(photos) == 0:
        raise AppError("At least one reference photo is required")

    # Each photo is validated independently rather than all-or-nothing: guided live capture
    # submits a burst of frames where some are expected to be blurry, mid-turn, or briefly
    # faceless, and a single bad frame shouldn't reject an otherwise-good enrollment.
    accepted: list[tuple[np.ndarray, np.ndarray]] = []  # (image, embedding)
    rejected_count = 0
    for photo in photos:
        raw = await photo.read()
        arr = np.frombuffer(raw, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            rejected_count += 1
            continue
        try:
            embedding = face_id.embed_single_face(img)
        except NoFaceDetectedError:
            rejected_count += 1
            continue
        accepted.append((img, embedding))

    if not accepted:
        raise NoFaceDetectedError("No usable face found in any of the submitted photos")

    with SessionLocal() as session:
        worker = Worker(name=name)
        session.add(worker)
        session.flush()  # assigns worker.id

        worker_dir = ENROLL_PHOTOS_DIR / str(worker.id)
        worker_dir.mkdir(parents=True, exist_ok=True)

        for img, embedding in accepted:
            filename = f"{uuid.uuid4().hex}.jpg"
            cv2.imwrite(str(worker_dir / filename), img)
            session.add(FaceEmbedding(
                worker_id=worker.id,
                embedding=face_id.serialize_embedding(embedding),
                photo_path=f"{worker.id}/{filename}",
            ))

        session.commit()
        session.refresh(worker)
        return _to_out(worker, rejected_count=rejected_count)


@router.get("/{worker_id}/photos/{filename}")
async def get_worker_photo(worker_id: int, filename: str):
    path = safe_path_join(ENROLL_PHOTOS_DIR, str(worker_id), filename)
    if not path.exists():
        raise AppError("Photo not found")
    return FileResponse(path)


@router.delete("/{worker_id}")
async def delete_worker(worker_id: int):
    with SessionLocal() as session:
        worker = session.get(Worker, worker_id)
        if worker is None:
            raise WorkerNotFoundError("Worker not found")
        session.delete(worker)
        session.commit()

    worker_dir = ENROLL_PHOTOS_DIR / str(worker_id)
    shutil.rmtree(worker_dir, ignore_errors=True)
    return {"status": "deleted"}
