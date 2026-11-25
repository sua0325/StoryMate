const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

function localDay(date: Date) {
  // Compare calendar dates on a fixed-length scale, including across DST.
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

export function formatRelativeTime(date: Date, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / MINUTE_MS));
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 전`;

  const days = localDay(now) - localDay(date);
  if (days === 0) return `${Math.floor(minutes / 60)}시간 전`;
  if (days === 1) return "어제";
  if (days === 2) return "이틀 전";
  if (days < 7) return `${days}일 전`;

  const year = date.getFullYear() === now.getFullYear() ? "" : `${date.getFullYear()}년 `;
  return `${year}${date.getMonth() + 1}월 ${date.getDate()}일`;
}
