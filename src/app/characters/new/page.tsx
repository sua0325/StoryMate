import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import CharacterForm from "@/components/CharacterForm";

export const dynamic = "force-dynamic";

export default async function NewCharacter() {
  const userId = await getUserId();
  const worlds = await prisma.worldSetting.findMany({ where: { ownerId: userId }, select: { id: true, name: true }, orderBy: { updatedAt: "desc" } });
  return <CharacterForm worlds={worlds} />;
}
