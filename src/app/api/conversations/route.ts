import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { normalizePlot } from "@/lib/schemas";

const Body = z.object({ characterId: z.string(), plotId: z.string().nullable().default(null), worldId: z.string().nullable().default(null) });

export const POST = (req: Request) =>
  guard(async () => {
    const user = await getUser();
    const b = Body.parse(await readJson(req));
    const ch = await prisma.character.findFirst({ where: { id: b.characterId, OR: [{ isPublic: true }, { ownerId: user.id }] } });
    if (!ch) return fail("캐릭터를 찾을 수 없습니다.", 404);
    const plot = b.plotId ? await prisma.storyPlot.findFirst({ where: { id: b.plotId, ownerId: user.id } }) : null;
    if (b.plotId && !plot) return fail("플롯을 찾을 수 없습니다.", 404);
    const worldId = b.worldId ?? ch.worldId;
    if (worldId && !(await prisma.worldSetting.findFirst({ where: { id: worldId, ownerId: user.id } }))) {
      if (b.worldId) return fail("설정집을 찾을 수 없습니다.", 404);
    }
    const validWorld = worldId && (await prisma.worldSetting.findFirst({ where: { id: worldId, ownerId: user.id } })) ? worldId : null;

    const firstScene = plot ? normalizePlot(plot.data).firstScene : "";
    const greeting = ch.greeting.replaceAll("{{user}}", user.name ?? "사용자");
    const conv = await prisma.conversation.create({
      data: {
        userId: user.id, characterId: ch.id, plotId: plot?.id ?? null, worldId: validWorld,
        title: ch.name,
        sceneState: firstScene || null,
        messages: { create: [{ role: "assistant", content: firstScene ? `*${firstScene}*\n\n${greeting}` : greeting }] },
      },
    });
    return NextResponse.json({ id: conv.id });
  });
