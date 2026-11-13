import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };
const Patch = z.object({
  title: z.string().trim().min(1, "제목을 입력하세요.").max(60, "제목은 60자 이내로 입력하세요.").optional(),
  plotId: z.string().nullable().optional(),
  worldId: z.string().nullable().optional(),
});

export const PATCH = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    const b = Patch.parse(await readJson(req));
    if (!(await prisma.conversation.findFirst({ where: { id, userId } }))) return fail("대화를 찾을 수 없습니다.", 404);
    if (b.plotId && !(await prisma.storyPlot.findFirst({ where: { id: b.plotId, ownerId: userId } }))) return fail("플롯을 찾을 수 없습니다.", 404);
    if (b.worldId && !(await prisma.worldSetting.findFirst({ where: { id: b.worldId, ownerId: userId } }))) return fail("설정집을 찾을 수 없습니다.", 404);
    await prisma.conversation.update({ where: { id }, data: b });
    return NextResponse.json({ ok: true });
  });

export const DELETE = (_req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    const r = await prisma.conversation.deleteMany({ where: { id, userId } });
    if (!r.count) return fail("대화를 찾을 수 없습니다.", 404);
    return NextResponse.json({ ok: true });
  });
