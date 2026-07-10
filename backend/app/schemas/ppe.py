from pydantic import BaseModel


class PpeBox(BaseModel):
    class_id: int
    class_name: str
    # Normalized 0-1 fractions of frame width/height, not raw pixels — lets the frontend
    # place boxes correctly regardless of the displayed <video> element's CSS size.
    x1: float
    y1: float
    x2: float
    y2: float
    confidence: float


class PpeFrameResponse(BaseModel):
    boxes: list[PpeBox]
