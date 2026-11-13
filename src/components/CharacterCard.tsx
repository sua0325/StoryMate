import Link from "next/link";

export type CardChar = { id: string; name: string; tagline: string; genre: string; imageUrl: string | null; profile: unknown };

export default function CharacterCard({ c }: { c: CardChar }) {
  const p = (c.profile ?? {}) as Record<string, string>;
  const h = [...c.name].reduce((a, x) => a + x.charCodeAt(0), 0) % 360;
  return (
    <Link href={`/characters/${c.id}`} className="group overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 transition hover:border-violet-500">
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        {c.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.imageUrl} alt={c.name} className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-6xl font-bold text-white/90"
            style={{ background: `linear-gradient(135deg, hsl(${h} 60% 45%), hsl(${(h + 60) % 360} 60% 25%))` }}>
            {[...c.name][0]}
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-zinc-100">{c.genre}</span>
      </div>
      <div className="space-y-1 p-3">
        <div className="font-semibold text-zinc-100">{c.name}</div>
        <div className="line-clamp-1 text-sm text-violet-300">{c.tagline}</div>
        <div className="line-clamp-2 text-xs text-zinc-400">{p.personality || p.background || ""}</div>
      </div>
    </Link>
  );
}
