import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Pose {
  key: string;
  label: string;
}

const POSES: Pose[] = [
  { key: "straight", label: "Look straight ahead" },
  { key: "left", label: "Slowly turn your head left" },
  { key: "right", label: "Now turn your head right" },
];

const FRAMES_PER_POSE = 3;
const STEP_DURATION_MS = 1500;
const FRAME_INTERVAL_MS = STEP_DURATION_MS / FRAMES_PER_POSE;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function GuidedEnrollCapture({ onCaptured }: { onCaptured: (files: File[]) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cancelledRef = useRef(false);

  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [stepIndex, setStepIndex] = useState(0);
  const [frameCount, setFrameCount] = useState(0);
  const [capturedFiles, setCapturedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      stopCamera();
    };
  }, []);

  const captureFrame = async (): Promise<File | null> => {
    const video = videoRef.current;
    const capture = captureRef.current;
    if (!video || !capture || video.videoWidth === 0) return null;
    capture.width = video.videoWidth;
    capture.height = video.videoHeight;
    const ctx = capture.getContext("2d");
    ctx?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => capture.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) return null;
    return new File([blob], `capture-${Date.now()}.jpg`, { type: "image/jpeg" });
  };

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error("video element not mounted");
      video.srcObject = stream;
      await video.play();
      // videoWidth/videoHeight populate once metadata loads, which can lag a frame or two
      // behind play() resolving — wait for it so the very first capture isn't silently a no-op.
      for (let i = 0; i < 40 && video.videoWidth === 0; i++) {
        await sleep(25);
      }
    } catch {
      setError("Could not access camera — check browser permissions.");
      return;
    }

    cancelledRef.current = false;
    setPhase("running");
    const files: File[] = [];

    for (let i = 0; i < POSES.length; i++) {
      if (cancelledRef.current) return;
      setStepIndex(i);
      setFrameCount(0);
      for (let f = 0; f < FRAMES_PER_POSE; f++) {
        await sleep(FRAME_INTERVAL_MS);
        if (cancelledRef.current) return;
        const file = await captureFrame();
        if (file) files.push(file);
        setFrameCount(f + 1);
      }
    }

    if (cancelledRef.current) return;
    stopCamera();
    setCapturedFiles(files);
    setPhase("done");
    onCaptured(files);
  };

  const retake = () => {
    setCapturedFiles([]);
    setPhase("idle");
    setStepIndex(0);
    setFrameCount(0);
    onCaptured([]);
  };

  return (
    <div className="space-y-3">
      <div
        className="relative w-full max-w-full overflow-hidden rounded-xl bg-black ring-1 ring-foreground/10"
        style={{ aspectRatio: "4 / 3" }}
      >
        <video ref={videoRef} className="h-full w-full object-cover block" muted playsInline />

        {phase === "idle" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 p-4 text-center">
            <p className="max-w-xs text-xs text-white/80">
              You'll be prompted through a few head positions to capture multiple reference
              angles — this gives more accurate recognition than a single photo.
            </p>
            <Button type="button" onClick={start}>
              <Camera className="h-4 w-4 mr-1" /> Start Guided Capture
            </Button>
            {error && <p className="text-sm text-red-400">{error}</p>}
          </div>
        )}

        {phase === "done" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <CheckCircle2 className="h-10 w-10 text-primary" />
          </div>
        )}
      </div>
      <canvas ref={captureRef} className="hidden" />

      {phase === "running" && (
        <div className="space-y-1">
          <p className="text-sm font-medium">{POSES[stepIndex].label}</p>
          <div className="flex gap-1">
            {POSES.map((pose, i) => (
              <div
                key={pose.key}
                className={`h-1.5 flex-1 rounded-full ${
                  i < stepIndex ? "bg-primary" : i === stepIndex ? "bg-primary/50" : "bg-muted"
                }`}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground font-mono">
            Step {stepIndex + 1} of {POSES.length} · frame {frameCount}/{FRAMES_PER_POSE}
          </p>
        </div>
      )}

      {phase === "done" && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Captured {capturedFiles.length} reference frame{capturedFiles.length === 1 ? "" : "s"}.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={retake}>
            <RotateCcw className="h-3.5 w-3.5 mr-1" /> Retake
          </Button>
        </div>
      )}
    </div>
  );
}
