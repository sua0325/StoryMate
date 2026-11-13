import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { normalizePlot } from "@/lib/schemas";
import PlotEditor from "@/components/PlotEditor";

export const dynamic = "force-dynamic";

export default async function NewPlot({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind } = await searchParams;
  const userId = await getUserId();
  const characters = await prisma.character.findMany({ where: { OR: [{ isPublic: true }, { ownerId: userId }] }, select: { id: true, name: true }, orderBy: { createdAt: "desc" } });
  return <PlotEditor characters={characters} initial={{ title: "", kind: kind === "plot" ? "plot" : "storychat", data: normalizePlot({}), links: [] }} />;
}
