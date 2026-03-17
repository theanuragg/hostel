"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Home() {
  return (
    <main className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-3xl md:text-4xl">Hostel management, simplified.</CardTitle>
          <CardDescription className="max-w-2xl">
            A modern Next.js + Prisma starter for hostels: rooms, beds, bookings, and maintenance—built with a scalable UI system.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/dashboard">
              <Button size="lg">Open dashboard</Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="secondary">
                Sign in / Create account
              </Button>
            </Link>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <div className="rounded-(--radius) border border-border bg-secondary p-4">
              <p className="text-sm font-semibold tracking-tight">Bookings</p>
              <p className="mt-1 text-sm text-muted">Conflict-aware booking flow with fast UI.</p>
            </div>
            <div className="rounded-(--radius) border border-border bg-secondary p-4">
              <p className="text-sm font-semibold tracking-tight">Maintenance</p>
              <p className="mt-1 text-sm text-muted">Raise tickets, track status, prevent new bookings on beds.</p>
            </div>
            <div className="rounded-(--radius) border border-border bg-secondary p-4">
              <p className="text-sm font-semibold tracking-tight">Design system</p>
              <p className="mt-1 text-sm text-muted">Tokenized UI primitives + dark mode + scalable layout.</p>
            </div>
          </div>

          <div className="mt-6 rounded-(--radius) border border-border bg-card p-4">
            <p className="text-sm font-semibold tracking-tight">Demo credentials (after seeding)</p>
            <p className="mt-1 text-sm text-muted">
              <span className="font-mono">admin@example.com</span>,{" "}
              <span className="font-mono">manager@example.com</span>,{" "}
              <span className="font-mono">student@example.com</span> — password:{" "}
              <span className="font-mono">password123</span>
            </p>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

