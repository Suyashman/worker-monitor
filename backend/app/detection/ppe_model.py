import threading

import numpy as np

from app.config import PPE_WEIGHTS_PATH
from app.utils.errors import AppError

_lock = threading.Lock()
_model = None


def get_model():
    """Loads the PPE checkpoint once and keeps it resident in memory — reloading from disk
    per-request would make a live per-frame loop unusable."""
    global _model
    with _lock:
        if _model is None:
            from ultralytics import YOLO

            if not PPE_WEIGHTS_PATH.exists():
                raise AppError(f"PPE weights not found at {PPE_WEIGHTS_PATH}")
            _model = YOLO(str(PPE_WEIGHTS_PATH))
        return _model


def run_ppe_frame(image_bgr: np.ndarray, conf: float, iou: float) -> list[dict]:
    model = get_model()
    result = model.predict(image_bgr, conf=conf, iou=iou, verbose=False)[0]
    names = result.names
    h, w = image_bgr.shape[:2]

    boxes = []
    for box in result.boxes:
        x1, y1, x2, y2 = box.xyxy[0].tolist()
        class_id = int(box.cls[0])
        boxes.append({
            "class_id": class_id,
            "class_name": names[class_id],
            "x1": x1 / w,
            "y1": y1 / h,
            "x2": x2 / w,
            "y2": y2 / h,
            "confidence": float(box.conf[0]),
        })
    return boxes
