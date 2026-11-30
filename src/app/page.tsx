import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { ensureSamples } from "@/lib/samples";
import { GENRES } from "@/lib/fields";
import CharacterCard from "@/components/CharacterCard";
import Avatar from "@/components/Avatar";
import styles from "./home-banner.module.css";

export const dynamic = "force-dynamic";

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid w-full grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4">{children}</div>;
}

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string; genre?: string }> }) {
  const { q = "", genre = "" } = await searchParams;
  const userId = await getUserId();
  await ensureSamples();

  const visible: Prisma.CharacterWhereInput = { OR: [{ isPublic: true }, { ownerId: userId }] };
  const filtering = Boolean(q || genre);
  const where: Prisma.CharacterWhereInput = {
    AND: [
      visible,
      ...(q ? [{ OR: [{ name: { contains: q, mode: "insensitive" as const } }, { tagline: { contains: q, mode: "insensitive" as const } }] }] : []),
      ...(genre ? [{ genre }] : []),
    ],
  };

  const chip = (g: string) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (g) sp.set("genre", g);
    return `/?${sp.toString()}`;
  };
  const chips = (
    <div className="overflow-x-auto pb-1">
      <div className="flex w-max min-w-full justify-center gap-2">
        {["", ...GENRES].map((g) => (
          <Link key={g || "all"} href={chip(g)} className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm ${genre === g ? "border-brand-active bg-brand-fill text-white" : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"}`}>
            {g || "전체"}
          </Link>
        ))}
      </div>
    </div>
  );

  const search = (
    <form action="/" className="mx-auto flex w-full max-w-3xl gap-2">
      <input name="q" defaultValue={q} placeholder="캐릭터 이름이나 소개로 검색" className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm placeholder:text-zinc-500 focus:border-brand-accent focus:outline-none" />
      {genre && <input type="hidden" name="genre" value={genre} />}
      <button className="shrink-0 whitespace-nowrap rounded-xl bg-zinc-800 px-5 text-sm hover:bg-zinc-900">검색</button>
    </form>
  );

  if (filtering) {
    const found = await prisma.character.findMany({ where, orderBy: { createdAt: "desc" }, take: 60 });
    return (
      <div className="space-y-4">
        <div className="mx-auto w-full max-w-4xl space-y-3">{search}{chips}</div>
        <h2 className="text-lg font-semibold">검색 결과 {found.length}명</h2>
        {found.length ? <Grid>{found.map((c) => <CharacterCard key={c.id} c={c} />)}</Grid> : (
          <p className="rounded-2xl border border-dashed border-zinc-700 p-8 text-center text-zinc-400">조건에 맞는 캐릭터가 없습니다. <Link className="text-brand-accent" href="/characters/new">직접 만들어 보세요</Link></p>
        )}
      </div>
    );
  }

  const [recommended, popular, mine, recentConvs] = await Promise.all([
    prisma.character.findMany({ where: visible, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.character.findMany({ where: visible, orderBy: { conversations: { _count: "desc" } }, take: 8 }),
    prisma.character.findMany({ where: { ownerId: userId }, orderBy: { updatedAt: "desc" }, take: 8 }),
    prisma.conversation.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, include: { character: true }, take: 30 }),
  ]);
  const seen = new Set<string>();
  const recent = recentConvs.filter((c) => (seen.has(c.characterId) ? false : seen.add(c.characterId))).slice(0, 8);

  return (
    <div className="space-y-8 px-4 sm:px-8 lg:px-12">
      <section className={`${styles.banner} rounded-3xl border border-zinc-700 p-6 sm:p-10`}>
        <div aria-hidden="true" className={styles.artwork}>
          <div className={styles.image} />
        </div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">나만의 캐릭터와, 끝나지 않는 이야기</h1>
        <p className="mt-2 max-w-xl text-sm text-white/90">캐릭터와 세계관을 만들고, 플롯을 설계하고, 나만의 이야기를 써내려가요.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/characters/new" className="rounded-xl bg-brand-fill text-white px-4 py-2.5 text-sm font-medium hover:bg-brand-hover">캐릭터 만들기</Link>
          <Link href="/plots/new?kind=storychat" className="rounded-xl border border-white/50 px-4 py-2.5 text-sm text-white hover:bg-white/10">AI와 스토리챗 플롯 만들기</Link>
          <Link href="/worlds/new" className="rounded-xl border border-white/50 px-4 py-2.5 text-sm text-white hover:bg-white/10">설정집 만들기</Link>
        </div>
      </section>

      <div className="mx-auto w-full max-w-4xl space-y-3">{search}{chips}</div>

      {recent.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">최근 대화한 캐릭터</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {recent.map((c) => (
              <Link key={c.id} href={`/chat/${c.id}`} className="flex w-20 shrink-0 flex-col items-center gap-1 text-center">
                <Avatar name={c.character.name} imageUrl={c.character.imageUrl} size={64} />
                <span className="w-full truncate text-xs text-zinc-300">{c.character.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3"><h2 className="text-lg font-semibold">인기 캐릭터</h2><Grid>{popular.map((c) => <CharacterCard key={c.id} c={c} />)}</Grid></section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">내 캐릭터</h2>
        {mine.length ? <Grid>{mine.map((c) => <CharacterCard key={c.id} c={c} />)}</Grid> : (
          <p className="rounded-2xl border border-dashed border-zinc-700 p-8 text-center text-zinc-400">아직 만든 캐릭터가 없습니다. <Link className="text-brand-accent" href="/characters/new">첫 캐릭터를 만들어 보세요</Link></p>
        )}
      </section>
      <section className="space-y-3"><h2 className="text-lg font-semibold">추천 캐릭터</h2><Grid>{recommended.map((c) => <CharacterCard key={c.id} c={c} />)}</Grid></section>
    </div>
  );
}
