import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { CharacterInput, normalizeProfile } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    if (!(await prisma.character.findFirst({ where: { id, ownerId: userId } }))) return fail("수정 권한이 없거나 캐릭터를 찾을 수 없습니다.", 404);
    const b = CharacterInput.parse(await readJson(req));
    if (b.worldId && !(await prisma.worldSetting.findFirst({ where: { id: b.worldId, ownerId: userId } }))) return fail("선택한 설정집을 찾을 수 없습니다.", 404);
    await prisma.character.update({
      where: { id },
      data: {
        name: b.name, tagline: b.tagline, genre: b.genre, imageUrl: b.imageUrl || null, greeting: b.greeting,
        isPublic: b.isPublic, worldId: b.worldId, profile: normalizeProfile(b.profile) as Prisma.InputJsonValue,
      },
    });
    return NextResponse.json({ id });
  });

export const DELETE = (_req: Request, { params }: Ctx) =>
  guard(async () => {
    const { id } = await params;
    const userId = await getUserId();
    const r = await prisma.character.deleteMany({ where: { id, ownerId: userId } });
    if (!r.count) return fail("삭제 권한이 없거나 캐릭터를 찾을 수 없습니다.", 404);
    return NextResponse.json({ ok: true });
  });
