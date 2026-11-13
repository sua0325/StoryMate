import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { normalizePlot } from "@/lib/schemas";
import PlotEditor from "@/components/PlotEditor";

export const dynamic = "force-dynamic";

export default async function EditPlot({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getUserId();
  const p = await prisma.storyPlot.findFirst({ where: { id, ownerId: userId }, include: { characters: true } });
  if (!p) notFound();
  const characters = await prisma.character.findMany({ where: { OR: [{ isPublic: true }, { ownerId: userId }] }, select: { id: true, name: true }, orderBy: { createdAt: "desc" } });
  return (
    <PlotEditor
      id={p.id}
      characters={characters}
      initial={{ title: p.title, kind: p.kind === "plot" ? "plot" : "storychat", data: normalizePlot(p.data), links: p.characters.map((l) => ({ characterId: l.characterId, role: l.role ?? "" })) }}
    />
  );
}
