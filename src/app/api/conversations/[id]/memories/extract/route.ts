import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { guard, readJson } from "@/lib/api";
import { extractLatest } from "@/lib/memory";

type Ctx = { params: Promise<{ id: string }> };
export const maxDuration = 60;

// 완료된 응답에서 장기 기억을 압축합니다.
export const POST = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    const b = z.object({
      force: z.boolean().default(false),
      messageId: z.string().min(1).max(100).optional(),
      scenarioUserName: z.string().trim().min(1).max(60).optional(),
    }).parse(await readJson(req));
    const scenarioUserName = process.env.NODE_ENV === "development" ? b.scenarioUserName : undefined;
    const r = await extractLatest(id, userId, b.force, scenarioUserName, b.messageId);
    return NextResponse.json(r);
  });
