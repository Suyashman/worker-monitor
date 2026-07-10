import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inferFaceFrame } from "@/api/face";
import type { FaceMatch } from "@/types/face";

const KNOWN_COLOR = "#22c55e";
const UNKNOWN_COLOR = "#ef4444";

export function FaceLiveFeed() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const captureRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [running, setRunning] = useState(false);
  const [faces, setFaces] = useState<FaceMatch[]>([]);
  const [error, setError] = useState<string | null>(null);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRunning(false);
    setFaces([]);
  };

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setError(null);
      setRunning(true);
    } catch {
      setError("Could not access camera — check browser permissions.");
    }
  };

  useEffect(() => () => stop(), []);

  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    let timeoutId = 0;

    // Fires the next capture the instant the previous round-trip finishes, instead of waiting
    // out a fixed interval — so the overlay updates as fast as the model/network actually allow.
    const tick = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const capture = captureRef.current;
      if (!video || !capture || video.videoWidth === 0) {
        timeoutId = window.setTimeout(tick, 50);
        return;
      }

      capture.width = video.videoWidth;
      capture.height = video.videoHeight;
      const ctx = capture.getContext("2d");
      ctx?.drawImage(video, 0, 0);

      capture.toBlob(
        async (blob) => {
          if (!blob) {
            if (!cancelled) timeoutId = window.setTimeout(tick, 0);
            return;
          }
          try {
            const res = await inferFaceFrame(blob);
            if (!cancelled) setFaces(res.faces);
          } catch {
            // Transient errors (model still loading, brief network hiccup) shouldn't stop the loop.
          } finally {
            if (!cancelled) timeoutId = window.setTimeout(tick, 0);
          }
        },
        "image/jpeg",
        0.85
      );
    };

    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [running]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = overlayRef.current;
    if (!video || !canvas) return;
    const w = video.clientWidth;
    const h = video.clientHeight;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    for (const face of faces) {
      const known = face.worker_id !== null;
      const color = known ? KNOWN_COLOR : UNKNOWN_COLOR;
      const x = face.x1 * w;
      const y = face.y1 * h;
      const width = (face.x2 - face.x1) * w;
      const height = (face.y2 - face.y1) * h;

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, width, height);

      const label = known ? `${face.name} (${(face.similarity * 100).toFixed(0)}%)` : "Unknown";
      ctx.font = "13px sans-serif";
      const textWidth = ctx.measureText(label).width;
      ctx.fillStyle = color;
      ctx.fillRect(x, Math.max(0, y - 18), textWidth + 10, 18);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, x + 5, Math.max(13, y - 5));
    }
  }, [faces]);

  const knownCount = faces.filter((f) => f.worker_id !== null).length;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {!running ? (
          <Button onClick={start}>
            <Camera className="h-4 w-4 mr-1" /> Start Camera
          </Button>
        ) : (
          <Button variant="destructive" onClick={stop}>
            <CameraOff className="h-4 w-4 mr-1" /> Stop Camera
          </Button>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="relative inline-block max-w-full rounded-xl overflow-hidden bg-black ring-1 ring-foreground/10">
        <video ref={videoRef} className="max-w-full block" muted playsInline />
        <canvas ref={overlayRef} className="absolute inset-0 pointer-events-none" />
      </div>
      <canvas ref={captureRef} className="hidden" />

      {running && (
        <p className="text-xs text-muted-foreground font-mono">
          {faces.length} face{faces.length === 1 ? "" : "s"} detected · {knownCount} recognized
        </p>
      )}
    </div>
  );
}
