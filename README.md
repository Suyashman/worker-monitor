# Worker Monitoring

Local worker identification (face recognition) and PPE detection on a live webcam feed, with
enrollment and results viewable in a browser. FastAPI backend + React/Vite/Tailwind frontend,
SQLite storage. No cloud dependency — everything runs on one machine.

## Architecture

- `backend/app` (FastAPI): `api/` routes → `detection/` (PPE model, face embedding/matching) →
  `models.py`/`db.py` (SQLAlchemy + SQLite). See `app/detection/face_id.py` for face embedding
  via [insightface](https://github.com/deepinsight/insightface) and `app/detection/ppe_model.py`
  for PPE detection via a trained [ultralytics](https://github.com/ultralytics/ultralytics) YOLO
  model.
- `frontend/src` (React + Vite + Tailwind v4): `pages/` (Live View, Worker Roster),
  `components/` (webcam capture loops, enrollment dialog), `api/` (typed fetch wrappers).
- `data/` (gitignored): SQLite DB, enrollment photos, snapshots — all local-only, never
  committed (this includes real face photos of enrolled workers).

## Setup on a new machine

### Backend

```powershell
cd backend
python -m venv venv
venv\Scripts\pip install -r requirements.txt
```

This installs `torch`/`ultralytics` (CPU by default — see note below for GPU), `insightface` +
`onnxruntime-gpu`, and the `nvidia-*-cu12` packages that provide `onnxruntime-gpu`'s CUDA runtime
DLLs on Windows (no system-wide CUDA Toolkit install needed; `app/detection/face_id.py` wires
these onto `PATH` at runtime). If there's no NVIDIA GPU, `insightface` falls back to CPU
automatically — still functional, just slower per frame.

**GPU PyTorch**: `requirements.txt` doesn't pin a CUDA build of `torch`/`torchvision` (that
depends on the machine's driver). For GPU-accelerated PPE inference, install the matching build
for your CUDA version instead of plain `pip install torch torchvision`, e.g.:
```powershell
venv\Scripts\pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124
```

**PPE model weights**: `app/config.py`'s `PPE_WEIGHTS_PATH` defaults to a path on the original
dev machine (a trained run from the companion
[dataset-manager](https://github.com/Suyashman/dataset-manager) project) and that repo's `runs/`
folder is gitignored there too, so a fresh clone of either repo has no trained weights. To use
PPE detection on a new machine, either train a model in dataset-manager and point
`PPE_WEIGHTS_PATH` (env var, overrides the default) at its `best.pt`, or skip PPE detection for
now — face enrollment and live recognition (`/api/face/frame`) work independently of it.

**Face model**: `insightface`'s `buffalo_l` model auto-downloads (~280MB) on first use — needs
internet access the first time the backend runs.

### Frontend

```powershell
cd frontend
npm install
```

### Running

One-click: `start.bat` (starts both servers). Manual — two terminals:
```
backend:  cd backend && venv\Scripts\python.exe -m uvicorn app.main:app --port 8001
frontend: cd frontend && npm run dev
```
Open `http://localhost:5173`. Live View asks for camera permission and shows live face
recognition; Worker Roster is where you enroll workers (guided multi-angle capture or manual
photo upload).

## Notes

- Enrolled worker face photos and embeddings are biometric-ish data — kept only in the
  gitignored `data/` folder, never committed.
- SQLite is used for simplicity at this scale; the schema uses plain SQLAlchemy types so it
  could move to Postgres later without a rewrite if needed.
