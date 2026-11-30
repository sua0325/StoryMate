import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { normalizeWorld } from "@/lib/schemas";
import WorldEditor from "@/components/WorldEditor";

export const dynamic = "force-dynamic";

export default async function EditWorld({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getUserId();
  const w = await prisma.worldSetting.findFirst({ where: { id, ownerId: userId } });
  if (!w) notFound();
  return <WorldEditor id={w.id} creationWizard initial={{ name: w.name, data: normalizeWorld(w.data) }} />;
}
