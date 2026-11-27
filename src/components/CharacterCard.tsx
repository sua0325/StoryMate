import Link from "next/link";

export type CardChar = { id: string; name: string; tagline: string; genre: string; imageUrl: string | null; profile: unknown };

export default function CharacterCard({ c }: { c: CardChar }) {
  const p = (c.profile ?? {}) as Record<string, string>;
  const tone = [...c.name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const hue = tone % 360;
  const lightness = 28 + (tone % 5);
  return (
    <Link href={`/characters/${c.id}`} className="group block min-w-0">
      <div className="relative aspect-[3/3.2] w-full overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 transition group-hover:border-brand-accent">
        {c.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.imageUrl} alt={c.name} className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <svg role="img" aria-label={`${c.name} 기본 프로필`} viewBox="0 0 600 640" className="h-full w-full transition group-hover:scale-105">
            <rect width="600" height="640" fill={`hsl(${hue} 12% ${lightness}%)`} />
            <text x="300" y="320" textAnchor="middle" dominantBaseline="middle" fill="#E4E4E7" fillOpacity=".58" fontFamily="system-ui, sans-serif" fontSize="48" fontWeight="700" letterSpacing="1">StoryMate</text>
          </svg>
        )}
      </div>
      <div className="space-y-1 px-1 pt-1 pb-1">
        <div className="truncate text-base font-semibold text-zinc-100 sm:text-lg">{c.name}</div>
        <div className="whitespace-pre-wrap wrap-anywhere text-xs font-medium text-brand-accent">{c.tagline}</div>
        <div className="line-clamp-2 min-h-8 text-xs leading-4 text-zinc-400">{p.personality || p.background || ""}</div>
      </div>
    </Link>
  );
}
