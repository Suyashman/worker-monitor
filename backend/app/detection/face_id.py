import json
import os
import sys
import threading
from pathlib import Path

import numpy as np

from app.config import FACE_MATCH_THRESHOLD
from app.utils.errors import NoFaceDetectedError

_lock = threading.Lock()
_app = None


_CUDA_RUNTIME_DLL_SUBDIRS = (
    "nvidia/cublas/bin",
    "nvidia/cudnn/bin",
    "nvidia/cuda_nvrtc/bin",
    "nvidia/cufft/bin",
    "nvidia/curand/bin",
    "nvidia/cusolver/bin",
    "nvidia/cusparse/bin",
    "nvidia/nvjitlink/bin",
    "nvidia/cuda_runtime/bin",
)


def _register_cuda_dll_dirs():
    """onnxruntime-gpu's wheel doesn't bundle its CUDA/cuDNN runtime (unlike torch's cu124
    wheel, which does) — it expects those DLLs discoverable via the classic PATH search order.
    `os.add_dll_directory` alone does NOT work here (onnxruntime loads its CUDA provider via a
    plain LoadLibrary call that ignores AddDllDirectory-registered paths), so this prepends to
    PATH instead. We pip-install the nvidia-*-cu12 packages purely for their .dll files, which
    avoids requiring a system-wide CUDA Toolkit install."""
    if sys.platform != "win32":
        return
    site_packages = Path(__file__).resolve().parents[2] / "venv" / "Lib" / "site-packages"
    dirs = [str(site_packages / rel) for rel in _CUDA_RUNTIME_DLL_SUBDIRS if (site_packages / rel).is_dir()]
    if dirs:
        os.environ["PATH"] = os.pathsep.join(dirs) + os.pathsep + os.environ["PATH"]


def _get_app():
    """Loads the insightface FaceAnalysis app once and keeps it resident — same rationale as
    ppe_model.get_model(): reloading per-request would make a live per-frame loop unusable."""
    global _app
    with _lock:
        if _app is None:
            _register_cuda_dll_dirs()
            from insightface.app import FaceAnalysis

            _app = FaceAnalysis(name="buffalo_l", providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
            _app.prepare(ctx_id=0, det_size=(640, 640))
        return _app


def detect_faces(image_bgr: np.ndarray) -> list[dict]:
    """Returns one entry per detected face: bbox in pixel xyxy, a 512-d L2-normalized
    embedding, and the detector's own confidence score."""
    app = _get_app()
    faces = app.get(image_bgr)
    return [
        {
            "bbox": tuple(f.bbox.tolist()),
            "embedding": f.normed_embedding,
            "det_score": float(f.det_score),
        }
        for f in faces
    ]


def embed_single_face(image_bgr: np.ndarray) -> np.ndarray:
    """For enrollment photos: requires exactly one face in the image."""
    faces = detect_faces(image_bgr)
    if len(faces) == 0:
        raise NoFaceDetectedError("No face detected in photo")
    if len(faces) > 1:
        raise NoFaceDetectedError("Multiple faces detected — use a photo with just one person")
    return faces[0]["embedding"]


def match(embedding: np.ndarray, roster: list[tuple[int, str, np.ndarray]]) -> tuple[int | None, str | None, float]:
    """roster: (worker_id, worker_name, reference_embedding) rows — one per enrolled photo, so a
    worker enrolled with several photos contributes several rows. Returns the best-matching
    worker if its similarity clears FACE_MATCH_THRESHOLD, else (None, None, best_similarity)."""
    best_id, best_name, best_sim = None, None, -1.0
    for worker_id, name, ref_embedding in roster:
        sim = float(np.dot(embedding, ref_embedding))
        if sim > best_sim:
            best_id, best_name, best_sim = worker_id, name, sim
    if best_sim < FACE_MATCH_THRESHOLD:
        return None, None, best_sim
    return best_id, best_name, best_sim


def serialize_embedding(embedding: np.ndarray) -> str:
    return json.dumps(embedding.tolist())


def deserialize_embedding(raw: str) -> np.ndarray:
    return np.array(json.loads(raw), dtype=np.float32)
