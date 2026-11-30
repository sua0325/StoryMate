import Link from "next/link";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import Avatar from "@/components/Avatar";
import DeleteButton from "@/components/DeleteButton";
import { AppearanceScope } from "@/components/Appearance";
import { RecentChatList, RecentChatTime } from "@/components/RecentChatTime";

export const dynamic = "force-dynamic";

export default async function ChatList() {
  const userId = await getUserId();
  const convs = await prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { character: true, plot: { select: { title: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  return (
    <AppearanceScope className="recent-chat-page mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold">최근 대화</h1>
      {convs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-700 p-10 text-center text-zinc-400">아직 대화가 없습니다. <Link href="/" className="text-brand-accent">캐릭터를 골라 대화를 시작해 보세요</Link></p>
      ) : (
        <RecentChatList>
          {convs.map((c) => {
            const preview = c.messages[0]?.content.replace(/\*/g, "").trim();
            const showCharacter = c.title !== c.character.name;
            return (
              <li key={c.id} className="relative flex items-center gap-2 pr-3 after:pointer-events-none after:absolute after:right-0 after:bottom-0 after:left-[calc(48px+1.5rem)] after:h-px after:bg-zinc-700/60 last:after:hidden hover:bg-zinc-800/40">
                <Link href={`/chat/${c.id}`} className="relative flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 focus-visible:z-10">
                  <Avatar name={c.character.name} imageUrl={c.character.imageUrl} size={48} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-base font-semibold text-zinc-100">{c.title}</span>
                      <RecentChatTime dateTime={c.updatedAt.toISOString()} />
                    </div>
                    {preview && <div className="truncate text-xs text-zinc-400">{preview}</div>}
                    {(showCharacter || c.plot) && (
                      <div className="flex items-baseline gap-1 text-xs text-zinc-400">
                        {showCharacter && <span className="truncate text-brand-accent">{c.character.name}</span>}
                        {showCharacter && c.plot && <span aria-hidden="true">·</span>}
                        {c.plot && <span className="truncate">{c.plot.title}</span>}
                      </div>
                    )}
                  </div>
                </Link>
                <DeleteButton
                  url={`/api/conversations/${c.id}`}
                  confirmText="이 대화를 삭제할까요? 되돌릴 수 없습니다."
                  label={`${c.title} 대화 삭제`}
                  className="grid size-11 shrink-0 place-items-center focus-visible:text-red-400"
                  icon={
                    <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v5m4-5v5" />
                    </svg>
                  }
                />
              </li>
            );
          })}
        </RecentChatList>
      )}
    </AppearanceScope>
  );
}
