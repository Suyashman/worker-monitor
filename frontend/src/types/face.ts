export interface FaceMatch {
  worker_id: number | null;
  name: string | null;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  det_score: number;
  similarity: number;
}

export interface FaceFrameResponse {
  faces: FaceMatch[];
}
