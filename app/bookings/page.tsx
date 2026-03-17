"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchJson, ApiError } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Table } from "@/components/ui/table";

type Booking = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  bed: {
    identifier: string;
    room: {
      number: string;
      block: {
        name: string;
        hostel: {
          name: string;
        };
      };
    };
  };
};

export default function BookingsPage() {
  const router = useRouter();
  const bookingsQuery = useQuery({
    queryKey: ["bookings"],
    queryFn: async () => {
      const data = await fetchJson<{ bookings: Booking[] }>("/api/bookings");
      return data.bookings ?? [];
    },
  });

  useEffect(() => {
    if (bookingsQuery.error instanceof ApiError && bookingsQuery.error.status === 401) {
      router.push("/login");
    }
  }, [bookingsQuery.error, router]);

  const rows = bookingsQuery.data ?? [];

  const columns = useMemo(
    () => [
      {
        key: "location",
        header: "Location",
        cell: (b: Booking) => (
          <div>
            <p className="text-sm font-medium">
              {b.bed.room.block.hostel.name} · {b.bed.room.block.name}
            </p>
            <p className="text-xs text-muted">
              Room {b.bed.room.number} · Bed {b.bed.identifier}
            </p>
          </div>
        ),
        sortValue: (b: Booking) =>
          `${b.bed.room.block.hostel.name}-${b.bed.room.block.name}-${b.bed.room.number}-${b.bed.identifier}`,
      },
      {
        key: "dates",
        header: "Dates",
        cell: (b: Booking) => (
          <span className="text-sm text-muted">
            {new Date(b.startDate).toLocaleDateString()} –{" "}
            {new Date(b.endDate).toLocaleDateString()}
          </span>
        ),
        sortValue: (b: Booking) => new Date(b.startDate).getTime(),
      },
      {
        key: "status",
        header: "Status",
        cell: (b: Booking) => (
          <span className="inline-flex w-fit items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium uppercase tracking-wide text-muted">
            {b.status}
          </span>
        ),
        sortValue: (b: Booking) => b.status,
        className: "w-[140px]",
      },
    ],
    [],
  );

  return (
    <main className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
          <p className="mt-1 text-sm text-muted">Your current and past bookings.</p>
        </div>
        <Link href="/dashboard" className="text-sm font-medium hover:opacity-80">
          ← Back to dashboard
        </Link>
      </div>

      {bookingsQuery.isLoading ? (
        <Card>
          <CardContent className="space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </CardContent>
        </Card>
      ) : bookingsQuery.isError ? (
        <ErrorState
          message={(bookingsQuery.error as Error)?.message}
          onRetry={() => bookingsQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="Head to the dashboard to book a bed."
          actionLabel="Go to dashboard"
          onAction={() => router.push("/dashboard")}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>All bookings</CardTitle>
            <CardDescription>
              Sorted and paginated. (This table component is reusable across the app.)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table
              rows={rows}
              columns={columns}
              initialSort={{ key: "dates", direction: "desc" }}
              pageSize={50}
              virtualize
              maxBodyHeight={520}
            />
          </CardContent>
        </Card>
      )}
    </main>
  );
}

