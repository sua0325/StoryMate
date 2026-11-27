import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { PROFILE_FIELDS } from "@/lib/fields";
import { normalizeProfile } from "@/lib/schemas";
import Avatar from "@/components/Avatar";
import StartChat from "@/components/StartChat";

export const dynamic = "force-dynamic";

export default async function CharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getUserId();
  const c = await prisma.character.findFirst({
    where: { id, OR: [{ isPublic: true }, { ownerId: userId }] },
    include: { plots: true },
  });
  if (!c) notFound();
  const [plots, worlds, convs] = await Promise.all([
    prisma.storyPlot.findMany({ where: { ownerId: userId }, select: { id: true, title: true }, orderBy: { updatedAt: "desc" } }),
    prisma.worldSetting.findMany({ where: { ownerId: userId }, select: { id: true, name: true }, orderBy: { updatedAt: "desc" } }),
    prisma.conversation.findMany({ where: { userId, characterId: id }, orderBy: { updatedAt: "desc" }, take: 10 }),
  ]);
  const linked = new Set(c.plots.map((p) => p.plotId));
  const plotOpts = [...plots.map((p) => ({ ...p, linked: linked.has(p.id) }))].sort((a, b) => Number(b.linked) - Number(a.linked));
  const profile = normalizeProfile(c.profile);
  const visibleFields = PROFILE_FIELDS.filter((f) => f.key !== "rules" && profile[f.key]);
  const isOwner = c.ownerId === userId;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-4">
        <Avatar name={c.name} imageUrl={c.imageUrl} size={88} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-2xl font-bold">{c.name}</h1>
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs">{c.genre}</span>
          </div>
          <p className="whitespace-pre-wrap wrap-anywhere text-sm text-brand-accent">{c.tagline}</p>
          {isOwner && <Link href={`/characters/${c.id}/edit`} className="mt-1 inline-block text-sm text-zinc-400 hover:text-zinc-100">✏️ 캐릭터 설정 수정</Link>}
        </div>
      </div>

      <StartChat characterId={c.id} plots={plotOpts} worlds={worlds} defaultWorldId={isOwner ? c.worldId : null} />

      {convs.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">이전 대화</h2>
          {convs.map((v) => (
            <Link key={v.id} href={`/chat/${v.id}`} className="flex justify-between rounded-xl border border-zinc-700 px-4 py-3 text-sm hover:border-brand-accent">
              <span className="truncate">{v.title}</span>
              <span className="shrink-0 pl-3 text-zinc-500">{v.updatedAt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}</span>
            </Link>
          ))}
        </section>
      )}

      {c.greeting.trim() && (
        <section className="space-y-2">
          <h2 className="font-semibold">첫 인사말</h2>
          <p className="whitespace-pre-wrap rounded-2xl border border-zinc-700 bg-zinc-900/50 p-4 text-sm text-zinc-300">{c.greeting}</p>
        </section>
      )}

      {visibleFields.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">캐릭터 정보</h2>
          <div className="space-y-3 rounded-2xl border border-zinc-700 bg-zinc-900/50 p-4">
            {visibleFields.map((f) => (
              <div key={f.key}>
                <div className="text-xs text-zinc-500">{f.label}</div>
                <p className="whitespace-pre-wrap wrap-anywhere text-sm text-zinc-200">{profile[f.key]}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
