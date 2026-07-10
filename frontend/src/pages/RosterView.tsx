import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EnrollWorkerDialog } from "@/components/EnrollWorkerDialog";
import { listWorkers, deleteWorker } from "@/api/workers";
import { ApiError } from "@/api/client";
import type { Worker } from "@/types/workers";

export function RosterView() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listWorkers();
      setWorkers(res.workers);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not load workers";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleDelete = async (worker: Worker) => {
    try {
      await deleteWorker(worker.id);
      toast.success(`Removed ${worker.name}`);
      refresh();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not remove worker";
      toast.error(message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-heading font-medium">Worker Roster</h1>
          <p className="text-sm text-muted-foreground">
            Workers enrolled here are matched against faces on the live camera feed.
          </p>
        </div>
        <EnrollWorkerDialog onEnrolled={refresh} />
      </div>

      <Card className="p-0">
        {loading ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">Loading…</p>
        ) : workers.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-muted-foreground">
            <UserRound className="h-6 w-6" />
            <p className="text-sm">No workers enrolled yet.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14"></TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Enrolled</TableHead>
                <TableHead>Photos</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workers.map((worker) => (
                <TableRow key={worker.id}>
                  <TableCell>
                    {worker.thumbnail_url ? (
                      <img
                        src={worker.thumbnail_url}
                        alt={worker.name}
                        className="h-9 w-9 rounded-full object-cover ring-1 ring-foreground/10"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center">
                        <UserRound className="h-4 w-4 text-muted-foreground" />
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{worker.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(worker.enrolled_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{worker.photo_count}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" onClick={() => handleDelete(worker)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
