import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getServerUser(req);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const requests = await prisma.maintenanceRequest.findMany({
      where: {
        raisedById: user.id,
      },
      include: {
        hostel: true,
        room: true,
        bed: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ maintenanceRequests: requests });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load maintenance requests" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getServerUser(req);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const { hostelId, roomId, bedId, description } = body || {};

  if (!hostelId || !description) {
    return NextResponse.json(
      { error: "hostelId and description are required" },
      { status: 400 },
    );
  }

  try {
    const created = await prisma.maintenanceRequest.create({
      data: {
        hostelId,
        roomId: roomId ?? null,
        bedId: bedId ?? null,
        raisedById: user.id,
        description,
      },
    });

    // If a bed is specified, mark it inactive to prevent new bookings.
    if (bedId) {
      await prisma.bed.update({
        where: { id: bedId },
        data: {
          isActive: false,
        },
      });
    }

    return NextResponse.json({ maintenanceRequest: created }, { status: 201 });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create maintenance request" },
      { status: 400 },
    );
  }
}

