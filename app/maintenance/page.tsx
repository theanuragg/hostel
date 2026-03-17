"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ApiError, fetchJson } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FieldError, Label, Select, Textarea } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";

type Hostel = {
  id: string;
  name: string;
};

type RoomSummary = {
  hostel: Hostel;
};

type MaintenanceRequest = {
  id: string;
  description: string;
  status: string;
  createdAt: string;
};

const formSchema = z.object({
  hostelId: z.string().min(1, "Select a hostel"),
  description: z.string().min(8, "Add a bit more detail (min 8 characters)"),
});
type FormValues = z.infer<typeof formSchema>;

export default function MaintenancePage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const roomsQuery = useQuery({
    queryKey: ["rooms"],
    queryFn: async () =>
      (await fetchJson<{ rooms: RoomSummary[] }>("/api/rooms")).rooms,
  });

  const hostels = useMemo((): Hostel[] => {
    const unique: Record<string, Hostel> = {};
    (roomsQuery.data ?? []).forEach((room) => {
      unique[room.hostel.id] = room.hostel;
    });
    return Object.values(unique);
  }, [roomsQuery.data]);

  const requestsQuery = useQuery({
    queryKey: ["maintenanceRequests"],
    queryFn: async () =>
      (await fetchJson<{ maintenanceRequests: MaintenanceRequest[] }>(
        "/api/maintenance",
      )).maintenanceRequests ?? [],
  });

  useEffect(() => {
    if (requestsQuery.error instanceof ApiError && requestsQuery.error.status === 401) {
      router.push("/login");
    }
  }, [requestsQuery.error, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setValue,
    watch,
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { hostelId: "", description: "" },
    mode: "onTouched",
  });

  useEffect(() => {
    const current = watch("hostelId");
    if (!current && hostels.length > 0) {
      setValue("hostelId", hostels[0]!.id, { shouldValidate: true });
    }
  }, [hostels, setValue, watch]);

  const createMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      return await fetchJson<{ maintenanceRequest: MaintenanceRequest }>(
        "/api/maintenance",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        },
      );
    },
    onSuccess: async () => {
      toast.success("Request submitted");
      reset({ description: "", hostelId: watch("hostelId") });
      await queryClient.invalidateQueries({ queryKey: ["maintenanceRequests"] });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      toast.error(err instanceof Error ? err.message : "Failed to submit request");
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    await createMutation.mutateAsync(values);
  });

  return (
    <main className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Maintenance</h1>
          <p className="mt-1 text-sm text-muted">
            Raise tickets and track status updates.
          </p>
        </div>
        <Link href="/dashboard" className="text-sm font-medium hover:opacity-80">
          ← Back to dashboard
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New request</CardTitle>
          <CardDescription>
            Describe the issue clearly. For bed-specific issues we’ll later support selecting a bed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {roomsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-10 w-40" />
            </div>
          ) : roomsQuery.isError ? (
            <ErrorState
              message={(roomsQuery.error as Error)?.message}
              onRetry={() => roomsQuery.refetch()}
            />
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <Label htmlFor="hostelId">Hostel</Label>
                <Select id="hostelId" invalid={Boolean(errors.hostelId)} {...register("hostelId")}>
                  {hostels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </Select>
                {errors.hostelId?.message ? (
                  <FieldError>{String(errors.hostelId.message)}</FieldError>
                ) : null}
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe the issue (e.g., broken light, leaking tap)…"
                  invalid={Boolean(errors.description)}
                  {...register("description")}
                />
                {errors.description?.message ? (
                  <FieldError>{String(errors.description.message)}</FieldError>
                ) : null}
              </div>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Submitting…" : "Submit request"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {requestsQuery.isLoading ? (
        <Card>
          <CardContent className="space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </CardContent>
        </Card>
      ) : requestsQuery.isError ? (
        <ErrorState
          message={(requestsQuery.error as Error)?.message}
          onRetry={() => requestsQuery.refetch()}
        />
      ) : (requestsQuery.data?.length ?? 0) === 0 ? (
        <EmptyState title="No maintenance requests yet" description="Submit your first request above." />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Recent requests</CardTitle>
            <CardDescription>Latest requests you’ve raised.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {requestsQuery.data!.map((r) => (
                <li key={r.id} className="rounded-(--radius) border border-border bg-card p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <p className="text-sm font-medium">{r.description}</p>
                    <span className="w-fit rounded-full bg-secondary px-2.5 py-1 text-xs font-medium uppercase tracking-wide text-muted">
                      {r.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {new Date(r.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </main>
  );
}

