import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    void req;
    const rooms = await prisma.room.findMany({
      include: {
        block: {
          include: {
            hostel: true,
          },
        },
        beds: {
          include: {
            bookings: {
              where: {
                status: {
                  in: ["PENDING", "CONFIRMED", "CHECKED_IN"],
                },
              },
              select: {
                id: true,
                startDate: true,
                endDate: true,
                status: true,
              },
            },
          },
        },
      },
    });

    const data = rooms.map((room) => {
      const totalBeds = room.beds.length;
      const occupiedBeds = room.beds.filter((bed) =>
        bed.bookings.some(
          (b) => b.status === "CONFIRMED" || b.status === "CHECKED_IN",
        ),
      ).length;

      const availableBedIds = room.beds
        .filter((bed) => {
          if (!bed.isActive) return false;
          const hasActive = bed.bookings.some(
            (b) => b.status === "PENDING" || b.status === "CONFIRMED" || b.status === "CHECKED_IN",
          );
          return !hasActive;
        })
        .map((bed) => bed.id);

      return {
        id: room.id,
        number: room.number,
        roomType: room.roomType,
        capacity: room.capacity,
        hostel: {
          id: room.block.hostel.id,
          name: room.block.hostel.name,
        },
        block: {
          id: room.block.id,
          name: room.block.name,
        },
        totalBeds,
        occupiedBeds,
        availableBeds: totalBeds - occupiedBeds,
        availableBedIds,
      };
    });

    return NextResponse.json({ rooms: data });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load rooms" },
      { status: 500 },
    );
  }
}

