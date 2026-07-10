import { useState } from "react";
import { toast } from "sonner";
import { UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { GuidedEnrollCapture } from "@/components/GuidedEnrollCapture";
import { enrollWorker } from "@/api/workers";
import { ApiError } from "@/api/client";
import { cn } from "@/lib/utils";

type Mode = "guided" | "upload";

export function EnrollWorkerDialog({ onEnrolled }: { onEnrolled: () => void }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("guided");
  const [name, setName] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setName("");
    setPhotos([]);
    setMode("guided");
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setPhotos([]);
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Enter a worker name");
      return;
    }
    if (photos.length === 0) {
      toast.error(mode === "guided" ? "Capture at least one reference frame" : "Add at least one reference photo");
      return;
    }
    setSubmitting(true);
    try {
      const worker = await enrollWorker(name.trim(), photos);
      toast.success(
        worker.rejected_count > 0
          ? `Enrolled ${worker.name} — ${worker.photo_count} of ${worker.photo_count + worker.rejected_count} captures used`
          : `Enrolled ${worker.name}`
      );
      reset();
      setOpen(false);
      onEnrolled();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Enrollment failed";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="h-4 w-4 mr-1" /> Enroll Worker
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enroll a worker</DialogTitle>
          <DialogDescription>
            Add a name and reference images. Used to recognize this worker on the live camera
            feed.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="worker-name">Name</Label>
            <Input
              id="worker-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
            />
          </div>

          <div className="flex rounded-lg bg-muted p-0.5 text-sm">
            <button
              type="button"
              onClick={() => switchMode("guided")}
              className={cn(
                "flex-1 rounded-md py-1.5 font-medium transition-colors",
                mode === "guided" ? "bg-card shadow-sm" : "text-muted-foreground"
              )}
            >
              Guided Capture
            </button>
            <button
              type="button"
              onClick={() => switchMode("upload")}
              className={cn(
                "flex-1 rounded-md py-1.5 font-medium transition-colors",
                mode === "upload" ? "bg-card shadow-sm" : "text-muted-foreground"
              )}
            >
              Upload Photos
            </button>
          </div>

          {mode === "guided" ? (
            <GuidedEnrollCapture onCaptured={setPhotos} />
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="worker-photos">Reference photos</Label>
              <Input
                id="worker-photos"
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setPhotos(Array.from(e.target.files ?? []))}
              />
              <p className="text-xs text-muted-foreground">One face per photo, clear and well-lit.</p>
              {photos.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {photos.map((p, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between rounded-md bg-muted px-2 py-1 text-xs"
                    >
                      <span className="truncate">{p.name}</span>
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? "Enrolling…" : "Enroll"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
