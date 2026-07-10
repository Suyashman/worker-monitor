import { api } from "@/api/client";
import type { FaceFrameResponse } from "@/types/face";

export const inferFaceFrame = (frame: Blob) => {
  const fd = new FormData();
  fd.append("frame", frame, "frame.jpg");
  return api.postForm<FaceFrameResponse>("/face/frame", fd);
};
