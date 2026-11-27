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
        <h1 className="text-xl font-bold">내 설정집</h1>
        <Link href="/worlds/new" className="rounded-lg bg-brand-fill text-white px-3 py-2 text-sm hover:bg-brand-hover">+ 설정집 만들기</Link>
      </div>
      {worlds.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-700 p-10 text-center text-zinc-400">저장된 설정집이 없습니다. 세계관 아이디어를 적고 AI 초안을 받아 보세요.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {worlds.map((w) => (
            <div key={w.id} className="flex flex-col justify-between rounded-2xl border border-zinc-700 bg-zinc-900 p-4">
              <Link href={`/worlds/${w.id}`} className="space-y-1">
                <div className="font-semibold">{w.name}</div>
                <p className="line-clamp-2 text-sm text-zinc-400">{normalizeWorld(w.data).description || "설명이 없습니다."}</p>
              </Link>
              <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
                <span>캐릭터 {w._count.characters} · 대화 {w._count.conversations}</span>
                <DeleteButton url={`/api/worlds/${w.id}`} confirmText="이 설정집을 삭제할까요?" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
