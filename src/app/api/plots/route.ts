import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { PlotInput, normalizePlot } from "@/lib/schemas";

export const POST = (req: Request) =>
  guard(async () => {
    const userId = await getUserId();
    const b = PlotInput.parse(await readJson(req));
    const data = normalizePlot(b.data);
    const ids = b.links.map((l) => l.characterId);
    const ok = await prisma.character.count({ where: { id: { in: ids }, OR: [{ isPublic: true }, { ownerId: userId }] } });
    if (ok !== new Set(ids).size) return fail("연결할 수 없는 캐릭터가 포함되어 있습니다.", 400);
    const p = await prisma.storyPlot.create({
      data: {
        ownerId: userId, kind: b.kind, title: b.title, summary: data.oneLine || null, data: data as Prisma.InputJsonValue,
        characters: { create: [...new Map(b.links.map((l) => [l.characterId, l])).values()].map((l) => ({ characterId: l.characterId, role: l.role || null })) },
      },
    });
    return NextResponse.json({ id: p.id });
  });
