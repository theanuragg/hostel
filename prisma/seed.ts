import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const password = "password123";
  const passwordHash = await bcrypt.hash(password, 12);

  // Basic users (usable credentials for demo)
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: { passwordHash },
    create: {
      email: "admin@example.com",
      name: "Admin",
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const studentUser = await prisma.user.upsert({
    where: { email: "student@example.com" },
    update: { passwordHash },
    create: {
      email: "student@example.com",
      name: "Student One",
      passwordHash,
      role: Role.STUDENT,
    },
  });

  const staffUser = await prisma.user.upsert({
    where: { email: "manager@example.com" },
    update: { passwordHash },
    create: {
      email: "manager@example.com",
      name: "Hostel Manager",
      passwordHash,
      role: Role.MANAGER,
    },
  });

  const staff = await prisma.staff.upsert({
    where: { userId: staffUser.id },
    update: {},
    create: {
      userId: staffUser.id,
      roleDesc: "Hostel Manager",
    },
  });

  const student = await prisma.student.upsert({
    where: { userId: studentUser.id },
    update: {},
    create: {
      userId: studentUser.id,
      rollNumber: "ROLL-001",
      course: "Computer Science",
    },
  });

  // Hostel hierarchy (idempotent-ish: only create if not present)
  const existingHostel = await prisma.hostel.findFirst({
    where: { name: "Main Hostel" },
    include: {
      blocks: {
        include: {
          rooms: { include: { beds: true } },
        },
      },
    },
  });

  const hostel =
    existingHostel ??
    (await prisma.hostel.create({
      data: {
        name: "Main Hostel",
        address: "123 Campus Road",
        managerId: staffUser.id,
        blocks: {
          create: [
            {
              name: "Block A",
              rooms: {
                create: [
                  {
                    number: "A101",
                    capacity: 2,
                    roomType: "DOUBLE",
                    beds: { create: [{ identifier: "A101-1" }, { identifier: "A101-2" }] },
                  },
                  {
                    number: "A102",
                    capacity: 3,
                    roomType: "TRIPLE",
                    beds: {
                      create: [
                        { identifier: "A102-1" },
                        { identifier: "A102-2" },
                        { identifier: "A102-3" },
                      ],
                    },
                  },
                ],
              },
            },
            {
              name: "Block B",
              rooms: {
                create: [
                  {
                    number: "B201",
                    capacity: 1,
                    roomType: "SINGLE",
                    beds: { create: [{ identifier: "B201-1" }] },
                  },
                  {
                    number: "B202",
                    capacity: 2,
                    roomType: "DOUBLE",
                    beds: { create: [{ identifier: "B202-1" }, { identifier: "B202-2" }] },
                  },
                ],
              },
            },
          ],
        },
      },
      include: {
        blocks: {
          include: {
            rooms: {
              include: {
                beds: true,
              },
            },
          },
        },
      },
    }));

  // Seed a couple bookings (if none exist yet for this student)
  const existingBookings = await prisma.booking.count({
    where: { studentId: student.id },
  });

  const allBeds = hostel.blocks.flatMap((b) => b.rooms.flatMap((r) => r.beds));
  const [bed1, bed2] = allBeds;

  if (existingBookings === 0 && bed1 && bed2) {
    const now = new Date();
    await prisma.booking.createMany({
      data: [
        {
          studentId: student.id,
          bedId: bed1.id,
          status: "CONFIRMED",
          startDate: now,
          endDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        },
        {
          studentId: student.id,
          bedId: bed2.id,
          status: "CHECKED_OUT",
          startDate: new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000),
          endDate: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000),
        },
      ],
    });
  }

  // Seed a maintenance request
  const mrCount = await prisma.maintenanceRequest.count({
    where: { raisedById: studentUser.id },
  });
  if (mrCount === 0 && allBeds[0]) {
    await prisma.maintenanceRequest.create({
      data: {
        hostelId: hostel.id,
        roomId: allBeds[0].roomId,
        bedId: allBeds[0].id,
        raisedById: studentUser.id,
        description: "Ceiling light flickers intermittently.",
        status: "OPEN",
      },
    });
  }

  console.log("Seed complete.");
  console.log("Demo credentials:");
  console.log("- admin@example.com / password123");
  console.log("- manager@example.com / password123");
  console.log("- student@example.com / password123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

