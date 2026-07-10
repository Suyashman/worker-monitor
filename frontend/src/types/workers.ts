export interface Worker {
  id: number;
  name: string;
  enrolled_at: string;
  photo_count: number;
  thumbnail_url: string | null;
  rejected_count: number;
}

export interface WorkerListResponse {
  workers: Worker[];
}
