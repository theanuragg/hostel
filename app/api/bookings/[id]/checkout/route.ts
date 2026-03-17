import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerUser } from "@/lib/auth";
import type { Prisma } from "@prisma/client";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

export async function PATCH(req: NextRequest, context: Context) {
  const user = await getServerUser(req);

  if (!user || (user.role !== "ADMIN" && user.role !== "MANAGER" && user.role !== "STAFF")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: bookingId } = await context.params;

  try {
    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
      });

      if (!booking) {
        throw new Error("Booking not found");
      }

      if (booking.status !== "CHECKED_IN") {
        throw new Error("Only CHECKED_IN bookings can be checked out");
      }

      const result = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "CHECKED_OUT",
        },
      });

      return result;
    });

    return NextResponse.json({ booking: updated });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to perform checkout" },
      { status: 400 },
    );
  }
}

