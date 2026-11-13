import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson } from "@/lib/api";
import { WorldInput, normalizeWorld } from "@/lib/schemas";

export const POST = (req: Request) =>
  guard(async () => {
    const userId = await getUserId();
    const b = WorldInput.parse(await readJson(req));
    const w = await prisma.worldSetting.create({ data: { ownerId: userId, name: b.name, data: normalizeWorld(b.data) as Prisma.InputJsonValue } });
    return NextResponse.json({ id: w.id });
  });
