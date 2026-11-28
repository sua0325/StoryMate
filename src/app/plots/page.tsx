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
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold">내 플롯</h1>
          <span className="group relative inline-flex">
            <button type="button" aria-label="플롯 설명" aria-describedby="plot-info-tooltip" className="flex h-5 w-5 items-center justify-center rounded-full border border-zinc-600 text-xs font-medium text-zinc-400 transition hover:border-brand-accent hover:text-brand-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent">i</button>
            <span id="plot-info-tooltip" role="tooltip" className="pointer-events-none invisible absolute left-full top-0 z-20 ml-2 w-64 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs leading-5 text-zinc-300 opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              플롯은 대화에서 펼칠 이야기의 개요, 인물 관계, 주요 사건을 정리하는 설정입니다. 저장한 플롯을 캐릭터와 연결해 대화에 활용할 수 있어요.
            </span>
          </span>
        </div>
        <div className="flex gap-2 text-sm">
          <Link href="/plots/new?kind=storychat" className="rounded-lg bg-brand-fill text-white px-3 py-2 hover:bg-brand-hover">AI와 스토리챗 플롯</Link>
          <Link href="/plots/new?kind=plot" className="rounded-lg border border-zinc-700 px-3 py-2 hover:bg-zinc-800">플롯 직접 설계</Link>
        </div>
      </div>
      {plots.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-700 p-10 text-center text-zinc-400">저장된 플롯이 없습니다. 아이디어 한 줄로 AI와 플롯을 만들어 보세요.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {plots.map((p) => (
            <div key={p.id} className="group flex min-h-48 flex-col justify-between rounded-2xl border border-zinc-700 bg-linear-to-br from-zinc-900 to-zinc-950 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-accent/70 hover:shadow-lg hover:shadow-brand-shadow/15">
              <Link href={`/plots/${p.id}`} className="flex flex-1 flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${p.kind === "storychat" ? "border-brand-accent/25 bg-brand-accent/10 text-brand-accent" : "border-zinc-700 bg-zinc-800/70 text-zinc-300"}`}>{p.kind === "storychat" ? "스토리챗" : "플롯"}</span>
                  <span aria-hidden="true" className="text-zinc-600 transition group-hover:translate-x-0.5 group-hover:text-brand-accent">↗</span>
                </div>
                <div>
                  <h2 className="line-clamp-1 text-base font-semibold text-zinc-100 transition group-hover:text-brand-accent">{p.title}</h2>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-400">{p.summary || "개요가 없습니다."}</p>
                </div>
              </Link>
              <div className="mt-4 flex items-center justify-between border-t border-zinc-800/80 pt-3 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-accent/70" />대화 {p._count.conversations}개</span>
                <DeleteButton url={`/api/plots/${p.id}`} confirmText="이 플롯을 삭제할까요?" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
