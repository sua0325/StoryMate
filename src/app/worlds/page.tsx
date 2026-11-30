import Link from "next/link";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { normalizeWorld } from "@/lib/schemas";
import DeleteButton from "@/components/DeleteButton";

export const dynamic = "force-dynamic";

export default async function Worlds() {
  const userId = await getUserId();
  const worlds = await prisma.worldSetting.findMany({ where: { ownerId: userId }, orderBy: { updatedAt: "desc" }, include: { _count: { select: { characters: true, conversations: true } } } });
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold">내 설정집</h1>
          <span className="group relative inline-flex">
            <button type="button" aria-label="설정집 설명" aria-describedby="world-info-tooltip" className="flex h-5 w-5 items-center justify-center rounded-full border border-zinc-600 text-xs font-medium text-zinc-400 transition hover:border-brand-accent hover:text-brand-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent">i</button>
            <span id="world-info-tooltip" role="tooltip" className="pointer-events-none invisible absolute left-full top-0 z-20 ml-2 w-64 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs leading-5 text-zinc-300 opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              설정집은 이야기의 세계관, 장소, 규칙, 역사와 인물 정보를 정리하는 공간입니다. 캐릭터나 대화에 연결해 설정을 이야기의 배경으로 활용할 수 있어요.
            </span>
          </span>
        </div>
        <Link href="/worlds/new" className="rounded-lg bg-brand-fill px-3 text-white py-2 text-sm hover:bg-brand-hover">+ 설정집 만들기</Link>
      </div>
      {worlds.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-700 p-10 text-center text-zinc-400">저장된 설정집이 없습니다. 세계관 아이디어를 적고 AI 초안을 받아 보세요.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {worlds.map((w) => (
            <div key={w.id} className="group flex h-fit self-start flex-col rounded-2xl border border-zinc-700 bg-linear-to-br from-zinc-900 to-zinc-950 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-accent/70 hover:shadow-lg hover:shadow-brand-shadow/15">
              <Link href={`/worlds/${w.id}`} className="flex flex-col gap-2">
                <h2 className="line-clamp-1 text-base font-semibold text-zinc-100 transition group-hover:text-brand-accent">{w.name}</h2>
                <p className="line-clamp-2 text-sm leading-6 text-zinc-400">{normalizeWorld(w.data).description || "설명이 없습니다."}</p>
              </Link>
              <div className="mt-2 flex items-center justify-between border-t border-zinc-800/80 pt-3 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-accent/70" />캐릭터 {w._count.characters} · 대화 {w._count.conversations}</span>
                <DeleteButton url={`/api/worlds/${w.id}`} confirmText="이 설정집을 삭제할까요?" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
