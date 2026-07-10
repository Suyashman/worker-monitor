from pydantic import BaseModel


class FaceMatch(BaseModel):
    worker_id: int | None
    name: str | None
    x1: float
    y1: float
    x2: float
    y2: float
    det_score: float
    similarity: float


class FaceFrameResponse(BaseModel):
    faces: list[FaceMatch]
