import { prisma } from "@/lib/db";

// 개발용 임시 인증: 고정 사용자 1명. 서비스 공개 전에 Auth.js 등으로 교체해야 합니다.
// 모든 API가 getUser()/getUserId()로 소유권을 검사하므로, 이 함수만 교체하면 됩니다.
const DEV_EMAIL = "dev@storymate.local";

export async function getUser() {
  return prisma.user.upsert({
    where: { email: DEV_EMAIL },
    update: {},
    create: { email: DEV_EMAIL, name: "사용자" },
  });
}
export async function getUserId() {
  return (await getUser()).id;
}

import type { User as AuthUser } from "@supabase/supabase-js";

/** Supabase 로그인 사용자 → 우리 DB User. 없으면 만들고, 같은 이메일의 User가 있으면 authId로 연결한다. */
export async function ensureAppUser(a: AuthUser) {
  const select = { id: true, email: true, name: true } as const;
  const linked = await prisma.user.findUnique({ where: { authId: a.id }, select });
  if (linked) return linked;

  const email = (a.email ?? "").toLowerCase();
  const name = typeof a.user_metadata?.name === "string" ? a.user_metadata.name : null;
  return prisma.user.upsert({
    where: { email },
    update: { authId: a.id },
    create: { authId: a.id, email, name },
    select,
  });
}