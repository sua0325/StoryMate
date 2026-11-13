import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { WorldInput, normalizeWorld } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    const b = WorldInput.parse(await readJson(req));
    const r = await prisma.worldSetting.updateMany({ where: { id, ownerId: userId }, data: { name: b.name, data: normalizeWorld(b.data) as Prisma.InputJsonValue } });
    if (!r.count) return fail("설정집을 찾을 수 없습니다.", 404);
    return NextResponse.json({ id });
  });

export const DELETE = (_req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    const r = await prisma.worldSetting.deleteMany({ where: { id, ownerId: userId } });
    if (!r.count) return fail("설정집을 찾을 수 없습니다.", 404);
    return NextResponse.json({ ok: true });
  });
