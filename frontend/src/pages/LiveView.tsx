import { FaceLiveFeed } from "@/components/FaceLiveFeed";

export function LiveView() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-heading font-medium">Live View</h1>
        <p className="text-sm text-muted-foreground">
          Detects faces in the camera feed and matches them against enrolled workers.
        </p>
      </div>
      <FaceLiveFeed />
    </div>
  );
}
