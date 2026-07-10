import { api } from "@/api/client";
import type { PpeFrameResponse } from "@/types/ppe";

export const inferPpeFrame = (frame: Blob) => {
  const fd = new FormData();
  fd.append("frame", frame, "frame.jpg");
  return api.postForm<PpeFrameResponse>("/ppe/frame", fd);
};
