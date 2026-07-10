import cv2
import numpy as np
from fastapi import APIRouter, File, Form, UploadFile

from app.config import DEFAULT_CONF, DEFAULT_IOU
from app.detection.ppe_model import run_ppe_frame
from app.schemas.ppe import PpeBox, PpeFrameResponse
from app.utils.errors import AppError

router = APIRouter()


@router.post("/frame", response_model=PpeFrameResponse)
async def ppe_frame(
    frame: UploadFile = File(...),
    conf: float = Form(DEFAULT_CONF, ge=0.0, le=1.0),
    iou: float = Form(DEFAULT_IOU, ge=0.0, le=1.0),
):
    frame_bytes = await frame.read()
    arr = np.frombuffer(frame_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise AppError("Could not decode frame")
    boxes = run_ppe_frame(img, conf, iou)
    return PpeFrameResponse(boxes=[PpeBox(**b) for b in boxes])
