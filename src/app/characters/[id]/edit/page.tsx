import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { normalizeProfile } from "@/lib/schemas";
import CharacterForm from "@/components/CharacterForm";

export const dynamic = "force-dynamic";

export default async function EditCharacter({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getUserId();
  const c = await prisma.character.findFirst({ where: { id, ownerId: userId } });
  if (!c) notFound();
  const worlds = await prisma.worldSetting.findMany({ where: { ownerId: userId }, select: { id: true, name: true }, orderBy: { updatedAt: "desc" } });
  return (
    <CharacterForm
      id={c.id}
      worlds={worlds}
      initial={{ name: c.name, tagline: c.tagline, genre: c.genre, imageUrl: c.imageUrl ?? "", greeting: c.greeting, isPublic: c.isPublic, worldId: c.worldId ?? "", profile: normalizeProfile(c.profile) }}
    />
  );
}
