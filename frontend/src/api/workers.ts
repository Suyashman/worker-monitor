import { api } from "@/api/client";
import type { Worker, WorkerListResponse } from "@/types/workers";

export const listWorkers = () => api.get<WorkerListResponse>("/workers");

export const enrollWorker = (name: string, photos: File[]) => {
  const fd = new FormData();
  fd.append("name", name);
  photos.forEach((p) => fd.append("photos", p));
  return api.postForm<Worker>("/workers", fd);
};

export const deleteWorker = (id: number) => api.del<{ status: string }>(`/workers/${id}`);
