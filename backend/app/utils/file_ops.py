from pathlib import Path

from app.utils.errors import PathTraversalError


def safe_path_join(base: Path, *parts: str) -> Path:
    candidate = base.joinpath(*parts).resolve()
    base_resolved = base.resolve()
    if base_resolved not in candidate.parents and candidate != base_resolved:
        raise PathTraversalError(f"Path escapes base directory: {candidate}")
    return candidate
