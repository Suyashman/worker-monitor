import cv2
import numpy as np
from fastapi import APIRouter, File, UploadFile

from app.db import SessionLocal
from app.detection import face_id
from app.models import FaceEmbedding, Worker
from app.schemas.face import FaceFrameResponse, FaceMatch
from app.utils.errors import AppError

router = APIRouter()


def _load_roster() -> list[tuple[int, str, np.ndarray]]:
    with SessionLocal() as session:
        rows = (
            session.query(FaceEmbedding, Worker.name)
            .join(Worker, FaceEmbedding.worker_id == Worker.id)
            .all()
        )
        return [
            (fe.worker_id, name, face_id.deserialize_embedding(fe.embedding))
            for fe, name in rows
        ]


@router.post("/frame", response_model=FaceFrameResponse)
async def face_frame(frame: UploadFile = File(...)):
    frame_bytes = await frame.read()
    arr = np.frombuffer(frame_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise AppError("Could not decode frame")

    h, w = img.shape[:2]
    detected = face_id.detect_faces(img)
    if not detected:
        return FaceFrameResponse(faces=[])

    roster = _load_roster()
    matches = []
    for face in detected:
        worker_id, name, similarity = face_id.match(face["embedding"], roster)
        x1, y1, x2, y2 = face["bbox"]
        matches.append(FaceMatch(
            worker_id=worker_id,
            name=name,
            x1=x1 / w,
            y1=y1 / h,
            x2=x2 / w,
            y2=y2 / h,
            det_score=face["det_score"],
            similarity=similarity,
        ))
    return FaceFrameResponse(faces=matches)
