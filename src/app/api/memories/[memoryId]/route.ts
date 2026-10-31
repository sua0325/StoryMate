import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { MemoryInput, toMemory } from "@/lib/memory";

type Ctx = { params: Promise<{ memoryId: string }> };

export const PUT = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { memoryId } = await params;
    const userId = await getUserId();
    if (!(await prisma.memoryEntry.findFirst({ where: { id: memoryId, conversation: { userId } } }))) return fail("기억을 찾을 수 없습니다.", 404);
    const b = MemoryInput.parse(await readJson(req));
    const m = await prisma.memoryEntry.update({
      where: { id: memoryId },
      data: {
        who: b.who, time: b.time, place: b.place, what: b.what, why: b.why, how: b.how, isMajor: b.isMajor,
        eventTitle: b.isMajor ? b.eventTitle || b.what.slice(0, 20) : "", eventDesc: b.isMajor ? b.eventDesc || b.what : "",
      },
    });
    return NextResponse.json({ memory: toMemory(m) });
  });

export const DELETE = (_req: Request, { params }: Ctx) =>
  guard(async () => {
    const { memoryId } = await params;
    const userId = await getUserId();
    const r = await prisma.memoryEntry.deleteMany({ where: { id: memoryId, conversation: { userId } } });
    if (!r.count) return fail("기억을 찾을 수 없습니다.", 404);
    return NextResponse.json({ ok: true });
  });
