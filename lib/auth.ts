import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/jwt";

export type AuthUser = {
  id: string;
  role: "ADMIN" | "MANAGER" | "STUDENT" | "STAFF";
};

export async function getServerUser(req: NextRequest): Promise<AuthUser | null> {
  const cookieToken = req.cookies.get("token")?.value;
  const headerToken = req.headers.get("authorization")?.replace("Bearer ", "");
  const token = cookieToken || headerToken;

  if (!token) return null;

  const payload = verifyAuthToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      role: true,
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    role: user.role,
  };
}


