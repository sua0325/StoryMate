import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { MemoryInput, toMemory } from "@/lib/memory";

type Ctx = { params: Promise<{ id: string }> };

// 사용자가 직접 기억/주요 사건을 추가
export const POST = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    if (!(await prisma.conversation.findFirst({ where: { id, userId } }))) return fail("대화를 찾을 수 없습니다.", 404);
    const b = MemoryInput.parse(await readJson(req));
    const turn = await prisma.message.count({ where: { conversationId: id, role: "user" } });
    const m = await prisma.memoryEntry.create({
      data: {
        conversationId: id, turn, who: b.who, time: b.time, place: b.place, what: b.what, why: b.why, how: b.how,
        isMajor: b.isMajor, eventTitle: b.isMajor ? b.eventTitle || b.what.slice(0, 20) : "", eventDesc: b.isMajor ? b.eventDesc || b.what : "",
      },
    });
    return NextResponse.json({ memory: toMemory(m) });
  });
