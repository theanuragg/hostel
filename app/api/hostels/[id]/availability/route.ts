import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_req: NextRequest, context: Context) {
  const { id: hostelId } = await context.params;

  try {
    const hostel = await prisma.hostel.findUnique({
      where: { id: hostelId },
      include: {
        blocks: {
          include: {
            rooms: {
              include: {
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
                        status: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!hostel) {
      return NextResponse.json({ error: "Hostel not found" }, { status: 404 });
    }

    const blocks = hostel.blocks.map((block) => {
      let totalBeds = 0;
      let occupiedBeds = 0;

      block.rooms.forEach((room) => {
        totalBeds += room.beds.length;
        occupiedBeds += room.beds.filter((bed) =>
          bed.bookings.some(
            (b) => b.status === "CONFIRMED" || b.status === "CHECKED_IN",
          ),
        ).length;
      });

      return {
        id: block.id,
        name: block.name,
        totalBeds,
        occupiedBeds,
        availableBeds: totalBeds - occupiedBeds,
      };
    });

    return NextResponse.json({
      hostel: {
        id: hostel.id,
        name: hostel.name,
        address: hostel.address,
      },
      blocks,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load availability" },
      { status: 500 },
    );
  }
}

