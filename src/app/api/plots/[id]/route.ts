import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { PlotInput, normalizePlot } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    if (!(await prisma.storyPlot.findFirst({ where: { id, ownerId: userId } }))) return fail("플롯을 찾을 수 없습니다.", 404);
    const b = PlotInput.parse(await readJson(req));
    const data = normalizePlot(b.data);
    const links = [...new Map(b.links.map((l) => [l.characterId, l])).values()];
    const ids = links.map((l) => l.characterId);
    const ok = await prisma.character.count({ where: { id: { in: ids }, OR: [{ isPublic: true }, { ownerId: userId }] } });
    if (ok !== ids.length) return fail("연결할 수 없는 캐릭터가 포함되어 있습니다.", 400);
    await prisma.$transaction([
      prisma.plotCharacter.deleteMany({ where: { plotId: id } }),
      prisma.storyPlot.update({
        where: { id },
        data: {
          kind: b.kind, title: b.title, summary: data.oneLine || null, data: data as Prisma.InputJsonValue,
          characters: { create: links.map((l) => ({ characterId: l.characterId, role: l.role || null })) },
        },
      }),
    ]);
    return NextResponse.json({ id });
  });

export const DELETE = (_req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    const r = await prisma.storyPlot.deleteMany({ where: { id, ownerId: userId } });
    if (!r.count) return fail("플롯을 찾을 수 없습니다.", 404);
    return NextResponse.json({ ok: true });
  });
