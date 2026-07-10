import { useEffect, useRef, useState } from "react";
import { inferPpeFrame } from "@/api/ppe";
import { classColor, normalizedToPixelBoxes } from "@/lib/boxMath";
import type { PpeBox } from "@/types/ppe";

export function PpeLiveFeed() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const captureRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [running, setRunning] = useState(false);
  const [boxes, setBoxes] = useState<PpeBox[]>([]);
  const [error, setError] = useState<string | null>(null);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRunning(false);
    setBoxes([]);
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
            const res = await inferPpeFrame(blob);
            if (!cancelled) setBoxes(res.boxes);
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

    for (const box of normalizedToPixelBoxes(boxes, w, h)) {
      const color = classColor(box.className);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      const label = `${box.className} ${box.confidence.toFixed(2)}`;
      ctx.font = "12px sans-serif";
      const textWidth = ctx.measureText(label).width;
      ctx.fillStyle = color;
      ctx.fillRect(box.x, Math.max(0, box.y - 16), textWidth + 8, 16);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, box.x + 4, Math.max(12, box.y - 4));
    }
  }, [boxes]);

  return (
    <div className="space-y-3">
      {!running ? (
        <button
          onClick={start}
          className="px-4 py-2 rounded-md bg-green-600 text-white hover:bg-green-700"
        >
          Start Camera
        </button>
      ) : (
        <button
          onClick={stop}
          className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700"
        >
          Stop Camera
        </button>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="relative inline-block max-w-full border rounded-md overflow-hidden bg-black">
        <video ref={videoRef} className="max-w-full block" muted playsInline />
        <canvas ref={overlayRef} className="absolute inset-0 pointer-events-none" />
      </div>
      <canvas ref={captureRef} className="hidden" />

      {running && (
        <p className="text-xs text-gray-500 font-mono">
          {boxes.length} detection{boxes.length === 1 ? "" : "s"}
        </p>
      )}
    </div>
  );
}
