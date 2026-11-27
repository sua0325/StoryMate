import Link from "next/link";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import DeleteButton from "@/components/DeleteButton";

export const dynamic = "force-dynamic";

export default async function Plots() {
  const userId = await getUserId();
  const plots = await prisma.storyPlot.findMany({ where: { ownerId: userId }, orderBy: { updatedAt: "desc" }, include: { _count: { select: { conversations: true } } } });
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">내 플롯</h1>
        <div className="flex gap-2 text-sm">
          <Link href="/plots/new?kind=storychat" className="rounded-lg bg-brand-fill text-white px-3 py-2 hover:bg-brand-hover">AI와 스토리챗 플롯</Link>
          <Link href="/plots/new?kind=plot" className="rounded-lg border border-zinc-700 px-3 py-2 hover:bg-zinc-800">플롯 직접 설계</Link>
        </div>
      </div>
      {plots.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-700 p-10 text-center text-zinc-400">저장된 플롯이 없습니다. 아이디어 한 줄로 AI와 플롯을 만들어 보세요.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {plots.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-zinc-700 bg-zinc-900 p-4">
              <Link href={`/plots/${p.id}`} className="space-y-1">
                <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs">{p.kind === "storychat" ? "스토리챗" : "플롯"}</span>
                <div className="font-semibold">{p.title}</div>
                <p className="line-clamp-2 text-sm text-zinc-400">{p.summary || "개요가 없습니다."}</p>
              </Link>
              <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
                <span>대화 {p._count.conversations}개</span>
                <DeleteButton url={`/api/plots/${p.id}`} confirmText="이 플롯을 삭제할까요?" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
