import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { normalizeProfile } from "@/lib/schemas";
import { toMemory } from "@/lib/memory";
import ChatClient from "./ChatClient";

export const dynamic = "force-dynamic";

const time = (d: Date) => d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul" });
const stamp = (d: Date) => d.toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul" });

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getUserId();
  const conv = await prisma.conversation.findFirst({
    where: { id, userId },
    include: { character: true, messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conv) notFound();

  const [plots, worlds, convs, memories] = await Promise.all([
    prisma.storyPlot.findMany({ where: { ownerId: userId }, select: { id: true, title: true }, orderBy: { updatedAt: "desc" } }),
    prisma.worldSetting.findMany({ where: { ownerId: userId }, select: { id: true, name: true }, orderBy: { updatedAt: "desc" } }),
    prisma.conversation.findMany({
      where: { userId }, orderBy: { updatedAt: "desc" }, take: 30,
      include: { character: { select: { name: true, imageUrl: true } } },
    }),
    prisma.memoryEntry.findMany({ where: { conversationId: id }, orderBy: [{ turn: "asc" }, { createdAt: "asc" }] }),
  ]);
  const p = normalizeProfile(conv.character.profile);

  return (
    <ChatClient
      conversationId={conv.id}
      initialTitle={conv.title}
      character={{
        id: conv.character.id, name: conv.character.name, imageUrl: conv.character.imageUrl,
        tagline: conv.character.tagline, genre: conv.character.genre,
        about: p.personality || p.background || "", canEdit: conv.character.ownerId === userId,
      }}
      plotId={conv.plotId ?? ""}
      worldId={conv.worldId ?? ""}
      plots={plots}
      worlds={worlds}
      conversations={convs.map((c) => ({ id: c.id, title: c.title, characterName: c.character.name, imageUrl: c.character.imageUrl, updated: stamp(c.updatedAt) }))}
      initialMessages={conv.messages.map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content, time: time(m.createdAt) }))}
      initialMemories={memories.map(toMemory)}
    />
  );
}
