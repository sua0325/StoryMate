import Link from "next/link";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import Avatar from "@/components/Avatar";
import DeleteButton from "@/components/DeleteButton";
import { AppearanceScope } from "@/components/Appearance";

export const dynamic = "force-dynamic";

export default async function ChatList() {
  const userId = await getUserId();
  const convs = await prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { character: true, plot: { select: { title: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  return (
    <AppearanceScope className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold">최근 대화</h1>
      {convs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-700 p-10 text-center text-zinc-400">아직 대화가 없습니다. <Link href="/" className="text-violet-400">캐릭터를 골라 대화를 시작해 보세요</Link></p>
      ) : (
        convs.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
            <Link href={`/chat/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={c.character.name} imageUrl={c.character.imageUrl} size={48} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2">
                  <span className="truncate font-medium">{c.title}</span>
                  <span className="shrink-0 text-xs text-zinc-500">{c.updatedAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short" })}</span>
                </div>
                <div className="truncate text-xs text-violet-300">{c.character.name}{c.plot ? ` · ${c.plot.title}` : ""}</div>
                <div className="truncate text-sm text-zinc-400">{c.messages[0]?.content.replace(/\*/g, "") ?? ""}</div>
              </div>
            </Link>
            <DeleteButton url={`/api/conversations/${c.id}`} confirmText="이 대화를 삭제할까요? 되돌릴 수 없습니다." />
          </div>
        ))
      )}
    </AppearanceScope>
  );
}
