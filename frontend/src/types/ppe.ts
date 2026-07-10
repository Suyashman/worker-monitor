export interface PpeBox {
  class_id: number;
  class_name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  confidence: number;
}

export interface PpeFrameResponse {
  boxes: PpeBox[];
}
