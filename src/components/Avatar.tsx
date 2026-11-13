export default function Avatar({ name, imageUrl, size = 48 }: { name: string; imageUrl?: string | null; size?: number }) {
  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt={name} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, fontSize: size / 2.4, background: `linear-gradient(135deg, hsl(${h} 65% 55%), hsl(${(h + 50) % 360} 65% 40%))` }}>
      {[...name][0] ?? "?"}
    </div>
  );
}
