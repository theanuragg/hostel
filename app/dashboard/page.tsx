"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchJson, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";

type Room = {
  id: string;
  number: string;
  roomType: string;
  capacity: number;
  hostel: {
    id: string;
    name: string;
  };
  block: {
    id: string;
    name: string;
  };
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  availableBedIds: string[];
};

type BookingResponse = {
  booking: {
    id: string;
    bedId: string;
    status: string;
  };
};

export default function DashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const roomsQuery = useQuery({
    queryKey: ["rooms"],
    queryFn: async () => {
      const data = await fetchJson<{ rooms: Room[] }>("/api/rooms");
      return data.rooms;
    },
  });

  const rooms = roomsQuery.data ?? [];

  const summary = useMemo(() => {
    const total = rooms.reduce((acc, r) => acc + r.totalBeds, 0);
    const occupied = rooms.reduce((acc, r) => acc + r.occupiedBeds, 0);
    const available = rooms.reduce((acc, r) => acc + r.availableBeds, 0);
    return { total, occupied, available };
  }, [rooms]);

  const bookingMutation = useMutation({
    mutationFn: async (room: Room) => {
      const bedId = room.availableBedIds?.[0];
      if (!bedId) throw new Error("No available bed found for this room");

      const payload = {
        bedId,
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };

      return await fetchJson<BookingResponse>("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    },
    onSuccess: async () => {
      toast.success("Booking created");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
      ]);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      toast.error(err instanceof Error ? err.message : "Failed to create booking");
    },
  });

  return (
    <main className="space-y-8">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <CardTitle className="text-2xl md:text-3xl">Dashboard</CardTitle>
              <CardDescription className="max-w-2xl">
                Quick view of capacity and availability. Book a bed or raise maintenance.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/bookings">
                <Button variant="secondary">View bookings</Button>
              </Link>
              <Link href="/maintenance">
                <Button variant="secondary">Maintenance</Button>
              </Link>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-(--radius) border border-border bg-secondary p-4">
              <p className="text-xs font-medium text-muted">Total beds</p>
              <p className="mt-1 text-xl font-semibold tracking-tight">
                {roomsQuery.isLoading ? <Skeleton className="h-7 w-16" /> : summary.total}
              </p>
            </div>
            <div className="rounded-(--radius) border border-border bg-secondary p-4">
              <p className="text-xs font-medium text-muted">Occupied</p>
              <p className="mt-1 text-xl font-semibold tracking-tight">
                {roomsQuery.isLoading ? <Skeleton className="h-7 w-16" /> : summary.occupied}
              </p>
            </div>
            <div className="rounded-(--radius) border border-border bg-secondary p-4">
              <p className="text-xs font-medium text-muted">Available</p>
              <p className="mt-1 text-xl font-semibold tracking-tight">
                {roomsQuery.isLoading ? <Skeleton className="h-7 w-16" /> : summary.available}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {roomsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : roomsQuery.isError ? (
        <ErrorState message={(roomsQuery.error as Error)?.message} onRetry={() => roomsQuery.refetch()} />
      ) : (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold tracking-tight">Rooms</h2>
              <p className="mt-1 text-sm text-muted">
                Book uses the first available bed for the room (easy to swap for a bed picker later).
              </p>
            </div>
          </div>

          {rooms.length === 0 ? (
            <EmptyState
              title="No rooms yet"
              description="Run migrations and seed to create demo data."
              actionLabel="Refresh"
              onAction={() => roomsQuery.refetch()}
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {rooms.map((room) => (
                <li key={room.id}>
                  <Card>
                    <CardContent>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-medium text-muted">
                            {room.hostel.name} · {room.block.name}
                          </p>
                          <p className="mt-1 text-lg font-semibold tracking-tight">
                            Room {room.number}
                          </p>
                          <p className="mt-1 text-sm text-muted">
                            {room.roomType} · Capacity {room.capacity}
                          </p>
                        </div>
                        <div className="rounded-(--radius) bg-secondary px-3 py-2 text-right">
                          <p className="text-xs font-medium text-muted">Availability</p>
                          <p className="mt-0.5 text-sm font-semibold">
                            {room.availableBeds} / {room.totalBeds}
                          </p>
                        </div>
                      </div>

                      <Button
                        className="mt-4 w-full"
                        disabled={
                          room.availableBeds <= 0 ||
                          (bookingMutation.isPending && bookingMutation.variables?.id === room.id)
                        }
                        onClick={() => bookingMutation.mutate(room)}
                      >
                        {bookingMutation.isPending && bookingMutation.variables?.id === room.id
                          ? "Creating booking…"
                          : room.availableBeds > 0
                            ? "Book a bed"
                            : "No beds available"}
                      </Button>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}

