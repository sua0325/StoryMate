import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { CharacterInput, normalizeProfile } from "@/lib/schemas";

export const POST = (req: Request) =>
  guard(async () => {
    const userId = await getUserId();
    const b = CharacterInput.parse(await readJson(req));
    if (b.worldId && !(await prisma.worldSetting.findFirst({ where: { id: b.worldId, ownerId: userId } }))) return fail("선택한 설정집을 찾을 수 없습니다.", 404);
    const c = await prisma.character.create({
      data: {
        ownerId: userId, name: b.name, tagline: b.tagline, genre: b.genre, imageUrl: b.imageUrl || null,
        greeting: b.greeting, isPublic: b.isPublic, worldId: b.worldId, profile: normalizeProfile(b.profile) as Prisma.InputJsonValue,
      },
    });
    return NextResponse.json({ id: c.id });
  });
