import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { guard, readJson } from "@/lib/api";
import { extractLatest } from "@/lib/memory";

type Ctx = { params: Promise<{ id: string }> };
export const maxDuration = 60;

// 가장 최근 응답 1턴을 AI가 5W1H로 정리해 저장 (force=true면 다시 만들기)
export const POST = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    const b = z.object({ force: z.boolean().default(false) }).parse(await readJson(req));
    const r = await extractLatest(id, userId, b.force);
    return NextResponse.json(r);
  });
