import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent

# Read-only dependency on the sibling datasetmanager project's trained PPE weights.
# Override via env var when datasetmanager produces a new run (e.g. after adding more
# PPE classes) so repointing here never needs a code change.
PPE_WEIGHTS_PATH = Path(os.environ.get(
    "PPE_WEIGHTS_PATH",
    r"C:\Users\2suya\Documents\Sparkline\datasetmanager\runs\PPE_Master_20260701_144331\weights\best.pt",
))

DATA_DIR = ROOT_DIR / "data"
SNAPSHOTS_DIR = DATA_DIR / "snapshots"
ENROLL_PHOTOS_DIR = DATA_DIR / "enrollment_photos"
DB_PATH = DATA_DIR / "worker_monitoring.db"

for d in (DATA_DIR, SNAPSHOTS_DIR, ENROLL_PHOTOS_DIR):
    d.mkdir(parents=True, exist_ok=True)

DEFAULT_CONF = 0.25
DEFAULT_IOU = 0.45

# Cosine similarity threshold for a face match (embeddings are L2-normalized, so dot product
# == cosine similarity). Below this, a detected face is reported as unknown rather than
# forced into the nearest enrolled worker.
FACE_MATCH_THRESHOLD = float(os.environ.get("FACE_MATCH_THRESHOLD", "0.45"))
