import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getServerUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getServerUser(req);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const student = await prisma.student.findUnique({
      where: { userId: user.id },
    });

    if (!student) {
      return NextResponse.json({ bookings: [] });
    }

    const bookings = await prisma.booking.findMany({
      where: {
        studentId: student.id,
      },
      include: {
        bed: {
          include: {
            room: {
              include: {
                block: {
                  include: {
                    hostel: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ bookings });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load bookings" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getServerUser(req);

  if (!user || user.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const { bedId, startDate, endDate } = body || {};

  if (!bedId || !startDate || !endDate) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  try {
    const booking = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const bed = await tx.bed.findUnique({
        where: { id: bedId },
      });

      if (!bed || !bed.isActive) {
        throw new Error("Bed unavailable");
      }

      const student = await tx.student.findUnique({
        where: { userId: user.id },
      });

      if (!student) {
        throw new Error("Student profile not found");
      }

      const start = new Date(startDate);
      const end = new Date(endDate);

      const overlapping = await tx.booking.findFirst({
        where: {
          bedId,
          status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
          OR: [
            {
              startDate: { lte: end },
              endDate: { gte: start },
            },
          ],
        },
      });

      if (overlapping) {
        throw new Error("Bed already booked for the chosen dates");
      }

      const created = await tx.booking.create({
        data: {
          studentId: student.id,
          bedId: bed.id,
          status: "CONFIRMED",
          startDate: start,
          endDate: end,
        },
      });

      return created;
    });

    return NextResponse.json({ booking }, { status: 201 });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create booking" },
      { status: 400 },
    );
  }
}

