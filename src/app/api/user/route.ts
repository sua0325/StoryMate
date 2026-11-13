import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson } from "@/lib/api";

const Body = z.object({ name: z.string().trim().min(1, "이름을 입력하세요.").max(30, "이름은 30자 이내로 입력하세요.") });

export const PUT = (req: Request) =>
  guard(async () => {
    const userId = await getUserId();
    const b = Body.parse(await readJson(req));
    await prisma.user.update({ where: { id: userId }, data: { name: b.name } });
    return NextResponse.json({ ok: true });
  });
