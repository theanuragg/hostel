import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signAuthToken } from "@/lib/jwt";

const SALT_ROUNDS = 12;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const { email, name, password } = body || {};

  if (!email || !name || !password) {
    return NextResponse.json(
      { error: "email, name and password are required" },
      { status: 400 },
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    return NextResponse.json(
      { error: "User with this email already exists" },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      role: "STUDENT",
      studentProfile: {
        create: {},
      },
    },
  });

  const token = signAuthToken({ sub: user.id, role: user.role });

  const res = NextResponse.json(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    },
    { status: 201 },
  );

  res.cookies.set("token", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  return res;
}

