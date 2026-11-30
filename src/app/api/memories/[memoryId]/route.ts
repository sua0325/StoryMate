import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { editMemory, MemoryInput } from "@/lib/memory";

type Ctx = { params: Promise<{ memoryId: string }> };

export const PUT = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { memoryId } = await params;
    const userId = await getUserId();
    const b = MemoryInput.parse(await readJson(req));
    const memory = await editMemory(memoryId, userId, b);
    if (!memory) return fail("기억을 찾을 수 없거나 다른 요청이 먼저 수정했습니다.", 404);
    return NextResponse.json({ memory });

  });

export const DELETE = (_req: Request, { params }: Ctx) =>
  guard(async () => {
    const { memoryId } = await params;
    const userId = await getUserId();
    const r = await prisma.memoryEntry.deleteMany({ where: { id: memoryId, conversation: { userId } } });
    if (!r.count) return fail("기억을 찾을 수 없습니다.", 404);
    return NextResponse.json({ ok: true });
  });
