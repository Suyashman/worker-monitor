from datetime import datetime

from pydantic import BaseModel


class WorkerOut(BaseModel):
    id: int
    name: str
    enrolled_at: datetime
    photo_count: int
    thumbnail_url: str | None
    rejected_count: int = 0


class WorkerListResponse(BaseModel):
    workers: list[WorkerOut]
