import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { addManual, MemoryInput } from "@/lib/memory";

type Ctx = { params: Promise<{ id: string }> };

// 사용자가 직접 입력한 기억을 추가합니다.
export const POST = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    if (!(await prisma.conversation.findFirst({ where: { id, userId } }))) return fail("대화를 찾을 수 없습니다.", 404);
    const b = MemoryInput.parse(await readJson(req));
    const turn = await prisma.message.count({ where: { conversationId: id, role: "user" } });
    return NextResponse.json({ memory: await addManual(id, turn, b) });
  });
