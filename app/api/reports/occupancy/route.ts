import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: NextRequest) {
  void _req;
  try {
    const hostels = await prisma.hostel.findMany({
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

    const report = hostels.map((hostel) => {
      let totalBeds = 0;
      let occupiedBeds = 0;

      hostel.blocks.forEach((block) => {
        block.rooms.forEach((room) => {
          totalBeds += room.beds.length;
          occupiedBeds += room.beds.filter((bed) =>
            bed.bookings.some(
              (b) => b.status === "CONFIRMED" || b.status === "CHECKED_IN",
            ),
          ).length;
        });
      });

      return {
        id: hostel.id,
        name: hostel.name,
        address: hostel.address,
        totalBeds,
        occupiedBeds,
        availableBeds: totalBeds - occupiedBeds,
        occupancyRate: totalBeds === 0 ? 0 : occupiedBeds / totalBeds,
      };
    });

    return NextResponse.json({ hostels: report });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load occupancy report" },
      { status: 500 },
    );
  }
}

